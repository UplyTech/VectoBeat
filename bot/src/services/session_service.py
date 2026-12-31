"""Everything around the music of a server: player message, status of the voice channel, summary, leaving.

Events, commands and the Control Panel report here what happened. The parts do not know each other.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Awaitable, Set

from src.services.channel_status_service import ChannelStatus
from src.services.empty_channel_service import EmptyChannels
from src.services.evening_service import Evenings
from src.services.first_song_service import FirstSong
from src.services.player_message_service import PlayerMessages
from src.services.volume_service import by_people

logger = logging.getLogger("VectoBeat.Session")


class SessionService:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self.messages = PlayerMessages(bot)
        self.status = ChannelStatus(bot)
        self.evenings = Evenings(bot)
        self.first_song = FirstSong(bot)
        self.empty = EmptyChannels(bot)
        self._running: Set[asyncio.Task[None]] = set()

    async def _guarded(self, work: Awaitable[Any]) -> None:
        """A problem with one part must not stop the music or the other parts."""
        try:
            await work
        except Exception:
            logger.exception("Work around the player failed")

    def later(self, work: Awaitable[Any]) -> None:
        """Do something without waiting for it."""
        task = asyncio.create_task(self._guarded(work))
        self._running.add(task)
        task.add_done_callback(self._running.discard)

    async def _forget(self, guild_id: int) -> None:
        """After the end of the music there is nothing to come back to."""
        if comeback := getattr(self.bot, "comeback", None):
            await self._guarded(comeback.forget(guild_id))

    # ------------------------------------------------------------------ what happened
    def changed(self, guild_id: int) -> None:
        """The player message may be out of date: paused, louder, another queue."""
        self.messages.wake(guild_id)

    async def started(self, player: Any, track: Any) -> None:
        """A song has begun."""
        if player.fetch("quiz"):  # nobody may see the answer
            return
        self.evenings.count(player, track)
        if guild := self.bot.get_guild(player.guild_id):
            await self._guarded(by_people(self.bot, guild, player))
        await self._guarded(self.messages.song_started(player))
        await self._guarded(self.first_song.started(player, track))
        await self._guarded(self.status.show(player, str(track.title)))
        await self._guarded(self.empty.check(player.guild_id))

    async def queue_ended(self, player: Any) -> None:
        """The last song is over. The evening is not, somebody may add another one."""
        if player.fetch("quiz"):
            return
        self.evenings.song_ended(player)
        await self._guarded(self.messages.idle(player.guild_id))
        await self._guarded(self.status.clear(player))
        await self._guarded(self.empty.check(player.guild_id))

    async def over(self, player: Any, *, leaving: bool = False) -> None:
        """Somebody has stopped the music, or the bot is about to leave."""
        await self._forget(player.guild_id)
        await self._guarded(self.messages.idle(player.guild_id))
        await self._guarded(self.status.clear(player))
        await self._guarded(self.evenings.finish(player))
        if leaving:
            self.empty.cancel(player.guild_id)
        else:
            await self._guarded(self.empty.check(player.guild_id))

    def stopped(self, player: Any) -> None:
        """Like ``over``, without waiting for it."""
        self.later(self.over(player))

    async def gone(self, guild_id: int) -> None:
        """The bot is no longer in the voice channel, whoever sent it away."""
        self.empty.cancel(guild_id)
        await self._forget(guild_id)
        await self._guarded(self.messages.idle(guild_id))

    async def close(self) -> None:
        self.messages.close()
        self.empty.close()
        for task in list(self._running):
            task.cancel()
