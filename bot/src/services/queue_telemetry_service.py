"""Webhook emitter for queue lifecycle telemetry."""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Dict, Optional, Tuple, Set, TypedDict

import aiohttp

from src.configs.sections.services import QueueTelemetryConfig
from src.services.queue_telemetry.payloads import TelemetryPayloads
from src.services.server_settings_service import ServerSettingsService

# The Control Panel offers these names to choose from; the website sends events under them.
PANEL_NAMES = {"play": "track_start", "skip": "dj_override", "queue_finished": "queue_idle"}

class TelemetryEnvelope(TypedDict):
    ts: int
    event: str
    guild_id: Optional[int]
    shard_id: Optional[int]
    data: Optional[Dict[str, Any]]


class QueueTelemetryService(TelemetryPayloads):
    """Push queue lifecycle events (play, skip, finish) to an external consumer."""

    MODE_CACHE_TTL = 300

    def __init__(self, config: QueueTelemetryConfig, settings: ServerSettingsService) -> None:
        self.config = config
        self.enabled = config.enabled and bool(config.endpoint)
        self.logger = logging.getLogger("VectoBeat.QueueTelemetry")
        self._queue: asyncio.Queue[TelemetryEnvelope] = asyncio.Queue()
        self._task: Optional[asyncio.Task[None]] = None
        self._session: Optional[aiohttp.ClientSession] = None
        self._endpoint: Optional[str] = config.endpoint
        self._settings = settings
        self._mode_cache: Dict[int, Tuple[str, float]] = {}
        self._webhook_cache: Dict[int, Tuple[bool, Set[str], float]] = {}

    async def start(self) -> None:
        if not self.enabled or self._task:
            return
        timeout = aiohttp.ClientTimeout(total=10)
        self._session = aiohttp.ClientSession(timeout=timeout)
        self._task = asyncio.create_task(self._worker())
        self.logger.info("Queue telemetry enabled. Endpoint=%s", self.config.endpoint)

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        if self._session:
            await self._session.close()
            self._session = None

    # ------------------------------------------------------------------ helpers
    async def emit(
        self,
        *,
        event: str,
        guild_id: Optional[int],
        shard_id: Optional[int],
        payload: Dict[str, Any],
    ) -> None:
        if not self.enabled:
            return
        envelope: TelemetryEnvelope = {
            "ts": int(time.time()),
            "event": event,
            "guild_id": guild_id if self.config.include_guild_metadata else None,
            "shard_id": shard_id if self.config.include_guild_metadata else None,
            "data": payload,
        }
        guild_id_int = int(guild_id) if guild_id else None
        mode = "advanced"
        if guild_id_int:
            allow, allowed_events = await self._webhook_preferences(guild_id_int)
            if not allow:
                return
            if allowed_events and not {event, PANEL_NAMES.get(event, event)} & allowed_events:
                return
            mode = await self._analytics_mode(guild_id_int)
        envelope["data"] = self._apply_policy(payload, mode)
        if envelope["data"] is None:
            return
        await self._queue.put(envelope)

    async def _worker(self) -> None:
        try:
            while True:
                envelope = await self._queue.get()
                await self._send(envelope)
        except asyncio.CancelledError:
            pass

    async def _send(self, envelope: TelemetryEnvelope) -> None:
        if not self._session or not self._endpoint:
            return
        headers = {"Content-Type": "application/json"}
        if self.config.api_key:
            headers["Authorization"] = f"Bearer {self.config.api_key}"
        try:
            async with self._session.post(self._endpoint, json=envelope, headers=headers) as resp:
                if resp.status >= 400:
                    text = await resp.text()
                    self.logger.error("Telemetry send failed (%s): %s", resp.status, text[:200])
        except aiohttp.ClientError as exc:
            self.logger.error("Telemetry transport error: %s", exc)
