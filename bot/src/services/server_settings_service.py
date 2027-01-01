"""Client for synchronising control-panel server settings into the bot."""

from __future__ import annotations

import asyncio
import logging
import time
from pathlib import Path
from typing import Dict, Optional, Union

import aiohttp

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.server_settings.automation import AutomationSettings
from src.services.server_settings.defaults import SettingValue
from src.services.server_settings.known import Known
from src.services.server_settings.limits import PlanLimits
from src.services.server_settings.modes import Modes
from src.services.server_settings.parity import Parity
from src.services.server_settings.remote import Remote
from src.services.server_settings.states import GuildSettingsState
from src.services.server_settings.stored import Stored


class ServerSettingsService(Modes, AutomationSettings, PlanLimits, Parity, Known, Remote, Stored):
    """Fetch and cache server configuration exposed via the control panel."""

    def __init__(self, config: ControlPanelAPIConfig, default_prefix: str = "!") -> None:
        self.config = config
        self.enabled = bool(config.enabled and config.base_url)
        self.logger = logging.getLogger("VectoBeat.ServerSettings")
        self._session: Optional[aiohttp.ClientSession] = None
        self._cache: Dict[int, tuple[GuildSettingsState, float]] = {}
        self._locks: Dict[int, asyncio.Lock] = {}
        self._endpoint = "/api/bot/server-settings"
        self.default_prefix = default_prefix or "!"
        self._global_defaults: Dict[str, SettingValue] = {}
        self._defaults_path = Path("data/bot_defaults.json")
        self._restore_global_defaults()
        self._incident_endpoint = "/api/bot/incident-mirror"

    async def start(self) -> None:
        """Initialise the HTTP session."""
        if not self.enabled or self._session:
            return
        timeout = aiohttp.ClientTimeout(total=max(3, self.config.timeout_seconds))
        self._session = aiohttp.ClientSession(timeout=timeout)
        self.logger.info(
            "Control panel settings enabled (cache=%ss).",
            max(5, self.config.cache_ttl_seconds),
        )

    async def close(self) -> None:
        """Dispose of the HTTP session and cache."""
        if self._session:
            await self._session.close()
            self._session = None
        self._cache.clear()
        self._locks.clear()
        self._global_defaults.clear()

    async def invalidate_all(self) -> None:
        """Drop all cached guild settings and global defaults."""
        self._cache.clear()
        self._global_defaults.clear()
        await self._persist_global_defaults()

    async def get_settings(self, guild_id: int) -> GuildSettingsState:
        """Return cached settings for ``guild_id``."""
        if not guild_id:
            return self._default_state()
        if not self.enabled or not self._session:
            return self._default_state()

        now = time.monotonic()
        cached = self._cache.get(guild_id)
        if cached and cached[1] > now:
            return cached[0]

        lock = self._locks.setdefault(guild_id, asyncio.Lock())
        async with lock:
            cached = self._cache.get(guild_id)
            if cached and cached[1] > time.monotonic():
                return cached[0]
            mirror = await self.fetch_incident_mirror(guild_id)
            if mirror:
                state = mirror
            else:
                state = await self._fetch_remote(guild_id)
            ttl = max(5, self.config.cache_ttl_seconds)
            self._cache[guild_id] = (state, time.monotonic() + ttl)
            return state

    async def update_settings(self, guild_id: int, updates: Dict[str, SettingValue]) -> Optional[GuildSettingsState]:
        """Persist updates via the control-panel API and refresh the cache."""
        if not self.enabled or not self._session or not updates:
            return None
        payload = {"guildId": str(guild_id), "settings": updates}
        response = await self._post_json(payload)
        if not response:
            return None
        state = self._state_from_payload(response)
        ttl = max(5, self.config.cache_ttl_seconds)
        self._cache[guild_id] = (state, time.monotonic() + ttl)
        await self.verify_settings(guild_id, state.signature)
        return state

    def invalidate(self, guild_id: Union[int, str]) -> None:
        """Evict cached settings for ``guild_id`` to force a refresh on next access."""
        try:
            resolved = int(guild_id)
        except (TypeError, ValueError):
            return
        if resolved in self._cache:
            self._cache.pop(resolved, None)
