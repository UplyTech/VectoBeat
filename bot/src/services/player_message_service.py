"""The player as a message in Discord: where it is, when it is sent and when it is updated.

There is one message per server that belongs to the running song. It is edited about every
15 seconds while the song moves on, and soon after something has changed. If nothing on it is
different, nothing is sent. Its place is kept in Redis (``player:message:<server>``), so that the
old one can be removed after a restart.
"""

from __future__ import annotations

import asyncio
from typing import Any, Dict

from src.services.bot_options import option
from src.services.player_message.channel import MusicChannel
from src.services.player_message.clock import Clock
from src.services.player_message.sending import Sending
from src.services.player_message.shown import Shown
from src.services.player_message.waiting import Waiting


class PlayerMessages(MusicChannel, Sending, Waiting, Clock):
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._shown: Dict[int, Shown] = {}
        self._tasks: Dict[int, asyncio.Task[None]] = {}
        self._wake: Dict[int, asyncio.Event] = {}
        self._locks: Dict[int, asyncio.Lock] = {}

    def _lock(self, guild_id: int) -> asyncio.Lock:
        return self._locks.setdefault(guild_id, asyncio.Lock())

    # ------------------------------------------------------------------ what happened
    async def song_started(self, player: Any) -> None:
        guild = self.bot.get_guild(player.guild_id)
        channel = self.channel_for(player)
        if guild is None or channel is None or player.current is None:
            return
        async with self._lock(guild.id):
            in_music_channel = self.is_music_channel(guild, channel)
            mode = "one" if in_music_channel else await option(self.bot, guild.id, "playerMessage")
            minimal = self.bot.profile_manager.get(guild.id).announcement_style == "minimal"
            shown = await self._known(guild.id)
            if mode == "on_request" and guild.id not in self._shown:
                return
            if mode != "on_request" and minimal and not in_music_channel:
                return  # music_events.py writes one line per song
            card = await self._card(player, guild)
            if shown and mode == "per_song":
                if shown.card:
                    await self._edit(guild, shown, shown.card, over=True)
                shown = None
            on_top = shown and shown.channel_id == channel.id and (shown.card or shown.idle) and (
                mode == "on_request" or channel.last_message_id == shown.message_id)
            if not (shown and on_top and await self._edit(guild, shown, card)):
                await self._remove(guild, shown)
                await self._send(guild, channel, card)
        self._start(guild.id)

    async def show(self, player: Any, channel: Any, inter: Any = None) -> bool:
        """Put the player at the bottom of ``channel`` because somebody asked for it."""
        guild = self.bot.get_guild(player.guild_id)
        async with self._lock(guild.id):
            await self._remove(guild, await self._known(guild.id))
            sent = await self._send(guild, channel, await self._card(player, guild), inter)
        self._start(guild.id)
        return sent is not None

    async def to_bottom(self, guild_id: int) -> None:
        """Send the message again if somebody has written below it."""
        guild = self.bot.get_guild(guild_id)
        player = self.bot.lavalink.player_manager.get(guild_id)
        shown = await self._known(guild_id)
        channel = guild.get_channel(shown.channel_id) if guild and shown else None
        if shown is None or channel is None or channel.last_message_id == shown.message_id:
            return
        if player and player.current and not player.fetch("quiz"):
            await self.show(player, channel)
        elif self.is_music_channel(guild, channel):
            await self.invite(guild, channel)

    def close(self) -> None:
        for guild_id in list(self._tasks):
            self._halt(guild_id)
