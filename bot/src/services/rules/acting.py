"""Does what a rule says."""

from __future__ import annotations

import asyncio
import time
from datetime import datetime
from typing import Any, Dict, Iterable, Optional

import discord

from src.services.greeting_service import GAME_CONSENT
from src.services.guild_options_service import GuildOptions, zone_of
from src.services.panel_errors import PanelError
from src.services.playlists.errors import PlaylistStorageError
from src.services.rules.common import KNOWN_SECONDS, MARKER_SECONDS, MUSIC_PAUSE, START_MINUTES, logger
from src.services.schedule.times import is_night
from src.services.volume_service import quieter
from src.utils.moods import mood_songs
from src.utils.part import Part


def _minutes(clock: str) -> int:
    hour, minute = clock.split(":")
    return int(hour) * 60 + int(minute)


class RuleActing(Part):
    """Does what a rule says."""

    async def queue_ended(self, player: Any) -> bool:
        """The last song is over. Returns whether a rule goes on with the music."""
        guild = self.bot.get_guild(player.guild_id)
        if guild is None or player.fetch("quiz"):
            return False
        for rule in await self._active(guild.id, "empty"):
            if await self._add(guild, rule, player.channel_id):
                return True
        return False

    async def run(self, guild: Any, now: datetime) -> None:
        """Look at the clock. Only for a bot that is already in a voice channel, everything else is the schedule."""
        rules = await self._active(guild.id, "time")
        player = self.bot.lavalink.player_manager.get(guild.id) if rules else None
        if player is None or not player.is_connected:
            return
        local = now.astimezone(zone_of((await GuildOptions(self._redis).get(guild.id))["timezone"]))
        clock = local.strftime("%H:%M")
        for rule in rules:
            if rule["then"] == "quieter":
                await self._volume(guild, rule["id"], rule["volume"] if is_night(clock, rule["at"], rule["until"]) else None)
                continue
            late = (_minutes(clock) - _minutes(rule["at"])) % (24 * 60)
            if late < START_MINUTES and await self._once(guild.id, rule["id"], (local.date().isoformat(), rule["at"]), MARKER_SECONDS):
                await self._add(guild, rule, player.channel_id)

    # ------------------------------------------------------------------ games
    async def game(self, guild: Any, user_id: int, games: Iterable[str]) -> None:
        """Somebody has started or ended a game. Nothing happens unless the server has a rule and the person has agreed."""
        if self._players[0] < time.monotonic():
            self._players = (time.monotonic() + KNOWN_SECONDS, {int(user) for user in await self._redis.hkeys(GAME_CONSENT)})
        if user_id not in self._players[1]:
            self._playing.pop((guild.id, user_id), None)
            return
        name = next(iter(games), "")
        before = self._playing.get((guild.id, user_id), "")
        if name == before:
            return
        self._playing.pop((guild.id, user_id), None)
        if name:
            self._playing[(guild.id, user_id)] = name
        rules = await self._active(guild.id, "game")
        channel = next((entry for entry in guild.voice_channels if user_id in entry.voice_states), None) if rules else None
        for rule in rules:
            if rule["then"] == "quieter":
                there = self.bot.lavalink.player_manager.get(guild.id)
                listening = {user for entry in guild.voice_channels if there and str(entry.id) == str(there.channel_id) for user in entry.voice_states}
                busy = any(place == guild.id and user in listening and self._fits(rule, other) for (place, user), other in self._playing.items())
                await self._volume(guild, rule["id"], rule["volume"] if busy else None)
            elif name and channel is not None and self._fits(rule, name):
                await self._music(guild, rule, channel)

    @staticmethod
    def _fits(rule: Dict[str, Any], game: str) -> bool:
        return rule["game"].lower() in game.lower()

    # ------------------------------------------------------------------ doing it
    async def _once(self, guild_id: int, rule_id: str, what: Any, seconds: int) -> bool:
        key = ":".join(("panel:ran", str(guild_id), rule_id, *(what if isinstance(what, tuple) else (str(what),))))
        return bool(await self._redis.set(key, "1", nx=True, ex=seconds))

    async def _volume(self, guild: Any, rule_id: str, volume: Optional[int]) -> None:
        player = self.bot.lavalink.player_manager.get(guild.id)
        if player and player.is_connected and await quieter(player, f"rule:{rule_id}", volume):
            await self.panel._publish(player, "volume")

    async def _music(self, guild: Any, rule: Dict[str, Any], channel: Any) -> bool:
        """Come along and play, but never into music that is already there."""
        player = self.bot.lavalink.player_manager.get(guild.id)
        if player and player.is_connected and (player.current is not None or str(player.channel_id) != str(channel.id)):
            return False
        return await self._once(guild.id, rule["id"], "music", MUSIC_PAUSE) and await self._add(guild, rule, channel.id)

    async def _add(self, guild: Any, rule: Dict[str, Any], channel_id: Any) -> bool:
        panel = self.panel
        try:
            if rule["then"] == "mood":
                songs = await mood_songs(self.bot, guild, rule["mood"])
                player = await panel._connect(guild, channel_id) if songs else None
                return bool(songs) and await panel._add(guild, player, songs, "rule") > 0
            answer = await panel._playlist_load(guild, {"name": rule["playlist"], "channelId": str(channel_id)})
            return bool(answer["added"] > 0)
        except (PanelError, PlaylistStorageError, discord.DiscordException, asyncio.TimeoutError) as exc:
            logger.info("Rule %s of guild %s did nothing: %s", rule["id"], guild.id, exc)
            return False
