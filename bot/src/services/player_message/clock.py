"""Moves the progress bar on."""

from __future__ import annotations

import asyncio

from src.services.player_message.common import GAP_SECONDS, UPDATE_SECONDS, logger
from src.utils.part import Part


class Clock(Part):
    """Moves the progress bar on."""

    # ------------------------------------------------------------------ keeping it up to date
    async def refresh(self, guild_id: int) -> bool:
        """Update the message if something is different. Returns False if there is nothing to update any more."""
        async with self._lock(guild_id):
            guild = self.bot.get_guild(guild_id)
            player = self.bot.lavalink.player_manager.get(guild_id)
            shown = self._shown.get(guild_id)
            if not (guild and player and player.current and shown and shown.card) or player.fetch("quiz"):
                return False
            card = await self._card(player, guild)
            return card == shown.card or await self._edit(guild, shown, card)

    def wake(self, guild_id: int) -> None:
        if event := self._wake.get(guild_id):
            event.set()

    def _start(self, guild_id: int) -> None:
        if guild_id not in self._shown:
            return
        task = self._tasks.get(guild_id)
        if task is None or task.done():
            self._wake[guild_id] = asyncio.Event()
            self._tasks[guild_id] = asyncio.create_task(self._run(guild_id, self._wake[guild_id]))

    async def _run(self, guild_id: int, event: asyncio.Event) -> None:
        while True:
            try:
                await asyncio.wait_for(event.wait(), UPDATE_SECONDS)
            except asyncio.TimeoutError:
                pass
            event.clear()
            try:
                if not await self.refresh(guild_id):
                    return
            except Exception:
                logger.exception("Player message of guild %s not updated", guild_id)
            await asyncio.sleep(GAP_SECONDS)

    def _halt(self, guild_id: int) -> None:
        self._wake.pop(guild_id, None)
        if task := self._tasks.pop(guild_id, None):
            task.cancel()
