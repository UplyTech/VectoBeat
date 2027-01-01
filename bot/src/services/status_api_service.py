"""Lightweight HTTP API that exposes live bot metrics to the frontend."""

from __future__ import annotations

import asyncio
import asyncio.subprocess
import logging
from collections import deque
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import discord
import lavalink
from aiohttp import ClientSession, web
from lavalink.events import TrackStartEvent

from src.configs.sections.services import StatusAPIConfig
from src.configs.settings import CONFIG
from src.services.status_api.auth import StatusAccess
from src.services.status_api.control import Control
from src.services.status_api.payload import Payload
from src.services.status_api.players import PlayerNumbers
from src.services.status_api.policies import Policies
from src.services.status_api.pushing import Pushing
from src.services.status_api.reconcile import Reconcile
from src.services.status_api.recording import Recording
from src.services.status_api.reloading import Reloading
from src.services.status_api.serving import Serving
from src.services.status_api.snapshot import Snapshot
from src.services.status_api.usage import UsageTotals


class StatusAPIService(
    Serving, StatusAccess, Snapshot, PlayerNumbers, Payload, Recording, UsageTotals, Pushing, Policies,
    Reconcile, Control, Reloading,
):
    """Serve JSON snapshots of guild, player, and command data for the frontend."""

    def __init__(self, bot: discord.Client, config: StatusAPIConfig) -> None:
        self.bot = bot
        self.config = config
        self.enabled = getattr(config, "enabled", False)
        self.logger = logging.getLogger("VectoBeat.StatusAPI")
        self._runner: Optional[web.AppRunner] = None
        self._site: Optional[web.TCPSite] = None
        self._app: Optional[web.Application] = None
        self._cache: Dict[str, Any] = {"payload": None, "expires": 0.0}
        self._streams_total = 0
        self._lock = asyncio.Lock()
        self._command_events: deque[float] = deque()
        self._incident_events: deque[float] = deque()
        self._listener_events: deque[Tuple[float, int]] = deque()
        self._commands_known: Tuple[List[Dict[str, Any]], str] = ([], "")
        self._commands_loaded: Optional[Tuple[int, ...]] = None
        self._commands_total = 0
        self._incidents_total = 0
        self._usage_storage_path = Path(__file__).resolve().parents[2] / "data" / "bot_usage_totals.json"
        self._last_usage_persist = 0.0
        control_panel_base = getattr(CONFIG, "control_panel_api", None)
        cp_base_url = getattr(control_panel_base, "base_url", None)
        cp_api_key = getattr(control_panel_base, "api_key", None)
        self._push_endpoint = config.push_endpoint or (f"{cp_base_url.rstrip('/')}/api/bot/metrics" if cp_base_url else None)
        self._push_token = config.push_token or config.api_key or cp_api_key
        self._push_interval = max(10, int(getattr(config, "push_interval_seconds", 30)))
        self._event_endpoint = config.event_endpoint or (f"{cp_base_url.rstrip('/')}/api/bot/events" if cp_base_url else None)
        self._event_token = config.event_token or config.push_token or config.api_key or cp_api_key
        self._usage_endpoint = config.usage_endpoint or (f"{cp_base_url.rstrip('/')}/api/bot/usage" if cp_base_url else None)
        self._usage_token = config.usage_token or config.event_token or config.push_token or config.api_key or cp_api_key
        self._push_task: Optional[asyncio.Task[None]] = None
        # While the website is away, the latest events are dropped instead of filling the memory.
        self._event_queue: asyncio.Queue[Dict[str, Any]] = asyncio.Queue(maxsize=5000)
        self._event_worker: Optional[asyncio.Task[None]] = None
        self._http_session: Optional[ClientSession] = None
        self._usage_sync_task: Optional[asyncio.Task[None]] = None
        self._usage_sync_inflight = False
        self._usage_sync_pending = False
        self._online_since = datetime.now(timezone.utc).isoformat()

    @lavalink.listener()  # type: ignore[misc]
    async def on_track_start(self, event: TrackStartEvent) -> None:
        if not isinstance(event, TrackStartEvent):
            return
        player = getattr(event, "player", None)
        guild_id = getattr(player, "guild_id", None) if player else None
        if guild_id is None:
            return
        track_payload = self._track_payload(getattr(event, "track", None))
        self.record_stream_event(guild_id=guild_id, track=track_payload)
