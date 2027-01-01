"""Fetches the settings again after "Apply" in the Control Panel, and every five minutes in any case.

What the bot asks for each time counts at once: YouTube, the sale of plans and the alarms. Everything
else is read at the start, the Control Panel says so next to it.
"""

from __future__ import annotations

import asyncio
import logging
import os
from typing import Any, Optional

from src.configs import managed
from src.configs import managed_fetch
from src.configs import managed_store
from src.configs.sections.services import ControlPanelAPIConfig
from src.services import seats
from src.utils.youtube import needs_replacement, youtube_enabled

logger = logging.getLogger("VectoBeat.Settings")

EVERY_SECONDS = 300


class ManagedSettings:
    def __init__(self, bot: Any, config: ControlPanelAPIConfig) -> None:
        self.bot = bot
        self.config = config
        self._task: Optional[asyncio.Task[None]] = None
        self._lock = asyncio.Lock()

    @property
    def _asks(self) -> bool:
        """Without a key, or in tests, nobody was asked at the start either."""
        return managed.CURRENT.version is not None or managed.CURRENT.pending

    async def start(self) -> None:
        if self._asks and not self._task:
            self._task = asyncio.create_task(self._loop())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            self._task = None

    async def _loop(self) -> None:
        while True:
            await asyncio.sleep(EVERY_SECONDS)
            await self.refresh()

    async def refresh(self) -> bool:
        """Return whether something new has arrived. What was there before stays if the website is away."""
        api_key = (self.config.api_key or "").strip()
        if not self._asks or not api_key:
            return False
        async with self._lock:
            try:
                answer = await asyncio.to_thread(managed_fetch.fetch, self.config.base_url, api_key, version=managed.CURRENT.version)
            except (managed_fetch.Unreachable, managed_fetch.Refused) as exc:
                logger.warning("Settings not renewed: %s", exc)
                return False
            if not answer["managed"] or answer.get("changed") is False:
                return False
            before = youtube_enabled()
            managed.apply(answer, os.environ)
            await asyncio.to_thread(managed_store.keep, answer, api_key)
        logger.info("New settings from the Control Panel, version %s.", answer["version"])
        try:
            await self.bot.watch.renew()
            if before != youtube_enabled():
                await self._youtube_changed()
        except Exception:
            logger.exception("Not every part of the bot took over the new settings")
        return True

    async def _youtube_changed(self) -> None:
        """Forget searches from before, and take what is playing from another service."""
        if cache := getattr(self.bot, "search_cache", None):
            cache.clear()
        if youtube_enabled():
            return
        for seat in (None, *seats.extras(self.bot)):
            with seats.acting(seat):
                for player in list(self.bot.lavalink.player_manager.players.values()):
                    song = player.current
                    if song is None or player.greeting or player.fetch("quiz") or not needs_replacement(song):
                        continue
                    position = int(player.position or 0)
                    # On repeat the player would put it back into the queue.
                    player.current = None
                    try:
                        await player.play(song, **({"start_time": position} if 0 < position < song.duration else {}))
                    except Exception as exc:
                        logger.warning("A song from YouTube could not be replaced in guild %s: %r", player.guild_id, exc)
