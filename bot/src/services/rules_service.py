"""Rules of a server in the form of a sentence: when this happens, then do that.

    When somebody joins the channel | the queue is empty | it is 22:00 | a game starts,
    then play their greeting | play a playlist | get quieter | play a mood.

The Control Panel writes them, the bot carries them out. They are stored as ``panel:rules:<server>``.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
import uuid
from datetime import datetime
from typing import Any, Dict, Iterable, List, Optional, Set, Tuple

import discord

from src.services.greeting_service import GAME_CONSENT, Greetings
from src.services.guild_options_service import GuildOptions, zone_of
from src.services.panel_errors import PanelError
from src.services.playlist_service import PlaylistStorageError
from src.services.schedule_service import clock_time, is_night
from src.services.volume_service import quieter
from src.utils.moods import MOODS, mood_songs

logger = logging.getLogger("VectoBeat.Rules")

RULE_LIMIT = 20
# What makes sense together. The same table is in frontend/components/panel/rules.ts.
MATCHES: Dict[str, Tuple[str, ...]] = {
    "join": ("greeting", "playlist", "mood"),
    "empty": ("playlist", "mood"),
    "time": ("quieter", "playlist", "mood"),
    "game": ("mood", "playlist", "quieter"),
}
# A rule that brings music rests for a while, so that whoever stops the music is not annoyed by it.
MUSIC_PAUSE = 30 * 60
START_MINUTES = 2
MARKER_SECONDS = 36 * 3600
GAME_LENGTH = 60
KNOWN_SECONDS = 60


def _key(guild_id: int) -> str:
    return f"panel:rules:{guild_id}"


def _minutes(clock: str) -> int:
    hour, minute = clock.split(":")
    return int(hour) * 60 + int(minute)


class Rules:
    def __init__(self, panel: Any) -> None:
        self.panel = panel
        self.bot = panel.bot
        self.greetings = Greetings(self.bot)
        self.actions = {"rules": self.board, "rule-save": self.save, "rule-delete": self.delete}
        # These concern a person and not a server.
        self.personal = {"me-auto": self.person, "me-auto-set": self.choose, "me-auto-delete": self.forget}
        self._known: Dict[int, Tuple[float, List[Dict[str, Any]]]] = {}
        # Who has allowed the bot to see that a game starts, and what they play. Only kept in memory.
        self._players: Tuple[float, Set[int]] = (0.0, set())
        self._playing: Dict[Tuple[int, int], str] = {}

    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    @property
    def sees_games(self) -> bool:
        """Whether the owner of the bot has switched on the Presence Intent."""
        return bool(getattr(getattr(self.bot, "intents", None), "presences", False) is True)

    # ------------------------------------------------------------------ what the page shows
    async def of(self, guild_id: int) -> List[Dict[str, Any]]:
        """Return the rules in the order they were made. They are asked for whenever somebody joins, so they are kept a moment."""
        kept = self._known.get(guild_id)
        if kept and kept[0] > time.monotonic():
            return kept[1]
        rules = sorted((json.loads(row) for row in await self._redis.hvals(_key(guild_id))), key=lambda rule: (rule["made"], rule["id"]))
        self._known[guild_id] = (time.monotonic() + KNOWN_SECONDS, rules)
        return rules

    async def board(self, guild: Any, _data: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "rules": [{key: value for key, value in rule.items() if key != "made"} for rule in await self.of(guild.id)],
            "playlists": sorted(await self.panel.library.lengths(guild.id)),
            "timezone": (await GuildOptions(self._redis).get(guild.id))["timezone"],
            "seesGames": self.sees_games,
        }

    async def save(self, guild: Any, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store a new or changed rule. Parts that do not belong to it are left out."""
        when, then = str(data.get("when")), str(data.get("then"))
        if then not in MATCHES.get(when, ()):
            raise PanelError("rule_incomplete", 400)
        rule_id = str(data.get("id") or uuid.uuid4().hex[:12])[:12]
        stored = await self._redis.hget(_key(guild.id), rule_id)
        if not stored and await self._redis.hlen(_key(guild.id)) >= RULE_LIMIT:
            raise PanelError("rules_full")
        rule: Dict[str, Any] = {
            "id": rule_id, "when": when, "then": then, "enabled": data.get("enabled") is not False,
            "made": json.loads(stored)["made"] if stored else time.time(),
        }
        if when == "time":
            rule["at"] = clock_time(data.get("at"))
            if then == "quieter":
                rule["until"] = clock_time(data.get("until"))
                if rule["until"] == rule["at"]:
                    raise PanelError("invalid_time", 400)
        if when == "game":
            rule["game"] = str(data.get("game") or "").strip()[:GAME_LENGTH]
        if then == "playlist":
            rule["playlist"] = self.panel._name({"name": data.get("playlist")})
        elif then == "mood":
            if data.get("mood") not in MOODS:
                raise PanelError("invalid_mode", 400)
            rule["mood"] = data["mood"]
        elif then == "quieter":
            rule["volume"] = max(1, min(100, int(data.get("volume") or 40)))
        await self._redis.hset(_key(guild.id), rule_id, json.dumps(rule))
        self._known.pop(guild.id, None)
        return {key: value for key, value in rule.items() if key != "made"}

    async def delete(self, guild: Any, data: Dict[str, Any]) -> None:
        rule_id = str(data.get("id") or "")
        await self._redis.hdel(_key(guild.id), rule_id)
        self._known.pop(guild.id, None)
        await self._volume(guild, rule_id, None)

    async def playlist_renamed(self, guild_id: int, old: str, new: str) -> None:
        for rule in await self.of(guild_id):
            if (rule.get("playlist") or "").lower() == old.lower():
                await self._redis.hset(_key(guild_id), rule["id"], json.dumps({**rule, "playlist": new}))
        self._known.pop(guild_id, None)

    async def _active(self, guild_id: int, when: str) -> List[Dict[str, Any]]:
        found = [rule for rule in await self.of(guild_id) if rule["when"] == when and rule["enabled"]]
        # Rules come with Starter. After a change to Free they stay stored and rest.
        return found if found and await self.bot.server_settings.tier(guild_id) != "free" else []

    # ------------------------------------------------------------------ what a person has chosen
    async def person(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Return the own greeting and whether the bot may see that a game starts."""
        user_id = self._user_id(data)
        return {
            "greeting": await self.greetings.get(user_id),
            "games": bool(await self._redis.hexists(GAME_CONSENT, str(user_id))),
            "seesGames": self.sees_games,
        }

    async def choose(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Allow or forbid the bot to react to games, or remove the own greeting."""
        user_id = self._user_id(data)
        if data.get("games") is True:
            await self._redis.hset(GAME_CONSENT, str(user_id), "1")
        elif data.get("games") is False:
            await self._redis.hdel(GAME_CONSENT, str(user_id))
            self._playing = {key: game for key, game in self._playing.items() if key[1] != user_id}
        if data.get("greeting") is False:
            await self.greetings.clear(user_id)
        self._players = (0.0, set())
        return await self.person(data)

    async def forget(self, data: Dict[str, Any]) -> Dict[str, Any]:
        return await self.choose({**data, "games": False, "greeting": False})

    @staticmethod
    def _user_id(data: Dict[str, Any]) -> int:
        value = str(data.get("actorId") or "")
        if not value.isdigit():
            raise PanelError("invalid_value", 400)
        return int(value)

    # ------------------------------------------------------------------ what happens on the server
    async def joined(self, guild: Any, channel: Any, user_id: int) -> None:
        """Somebody has come into a voice channel."""
        for rule in await self._active(guild.id, "join"):
            if rule["then"] == "greeting":
                await self.greetings.greet(guild, channel, user_id)
            elif channel != getattr(guild, "afk_channel", None):
                await self._music(guild, rule, channel)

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
