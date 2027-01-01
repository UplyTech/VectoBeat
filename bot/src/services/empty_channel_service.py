"""What happens when nobody listens: pause at once, leave after a while, go on if somebody returns.

The same time counts when people are there but no music plays. A server that wants the bot
around the clock (``stayConnected``, from the Starter plan) keeps it.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict

from src.services import seats
from src.services.bot_options import option, stays_connected
from src.services.voting.votes import listeners_of

logger = logging.getLogger("VectoBeat.EmptyChannel")
MINUTE = 60


class EmptyChannels:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._timers: Dict[int, asyncio.Task[None]] = {}
        self._locks: Dict[int, asyncio.Lock] = {}

    def _look(self, guild_id: int) -> tuple[Any, Any, Any]:
        """Return the server, the player and the voice channel, or None for what is not there."""
        guild = self.bot.get_guild(guild_id)
        client = getattr(self.bot, "lavalink", None)
        player = client.player_manager.get(guild_id) if client else None
        if guild is None or player is None or not player.is_connected or not player.channel_id:
            return guild, None, None
        return guild, player, guild.get_channel(int(player.channel_id))

    async def _wanted(self, guild_id: int) -> tuple[Any, bool]:
        """Return the player and whether the bot has a reason to stay."""
        guild, player, channel = self._look(guild_id)
        if player is None or channel is None:
            return None, False
        alone = not await listeners_of(self.bot, guild, channel, player)
        return player, not alone

    async def check(self, guild_id: int) -> None:
        """Look at the voice channel again. Call it whenever somebody came or went, or a song began or ended."""
        async with self._locks.setdefault(guild_id, asyncio.Lock()):
            player, people = await self._wanted(guild_id)
            if player is None:
                self.cancel(guild_id)
                return
            if await stays_connected(self.bot, guild_id):
                self.cancel(guild_id)
                await self._go_on(player)
                return
            if people:
                await self._go_on(player)
                if player.current is not None:
                    self.cancel(guild_id)
                    return
            elif player.current is not None and not player.paused:
                player.store("paused_alone", True)
                await player.set_pause(True)
                self.bot.session.changed(guild_id)
            if guild_id not in self._timers:
                self._timers[guild_id] = asyncio.create_task(self._leave_later(guild_id))

    async def _go_on(self, player: Any) -> None:
        if player.fetch("paused_alone"):
            player.store("paused_alone", None)
            if player.paused:
                await player.set_pause(False)
                self.bot.session.changed(player.guild_id)

    async def _leave_later(self, guild_id: int) -> None:
        await asyncio.sleep(await option(self.bot, guild_id, "leaveAfterMinutes") * MINUTE)
        self._timers.pop(guild_id, None)
        player, people = await self._wanted(guild_id)
        if player is None or (people and player.current is not None):
            return
        try:
            await self.bot.session.over(player, leaving=True)
            voice = seats.here(self.bot.get_guild(guild_id)).voice_client
            if voice:
                await voice.disconnect(force=True)
        except Exception:
            logger.exception("Could not leave the voice channel of guild %s", guild_id)

    def cancel(self, guild_id: int) -> None:
        timer = self._timers.pop(guild_id, None)
        if timer and timer is not asyncio.current_task():
            timer.cancel()

    def close(self) -> None:
        for guild_id in list(self._timers):
            self.cancel(guild_id)
