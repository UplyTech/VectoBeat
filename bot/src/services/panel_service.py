"""Music control for the website: player, queue, playlists, history, schedule and DJ roles.

The website checks who may do what before it calls the bot, and the status API
key protects the route. This service only does what a slash command could do.
"""

from __future__ import annotations

import asyncio
import json
import logging
import random
import time
import uuid
from collections import deque
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any, Awaitable, Callable, Deque, Dict, Iterable, List, Optional

import discord
import lavalink
from redis import RedisError

from src.services import seats
from src.services.first_song_service import celebrated
from src.services.lavalink_service import LavalinkVoiceClient
from src.services.listening_stats_service import ListeningStats
from src.services.panel_errors import PanelError as PanelError
from src.services.playlist_library_service import PlaylistLibrary
from src.services.playlist_service import PlaylistStorageError
from src.services.profile_service import start_volume
from src.services.recap_service import RecapService
from src.services.rules_service import Rules
from src.services.schedule_service import ScheduleService
from src.services.song_rules import arrange
from src.utils.tracks import continues, visible_song
from src.utils.youtube import refused

HISTORY_LENGTH = 500
# Shown in the DJ log, next to the same actions from Discord.
LOGGED_ACTIONS = {"skip", "stop", "clear", "remove", "move", "shuffle", "playlist-load"}
LOOP_MODES = {"off": 0, "track": 1, "queue": 2}
# Playlist for a new server, made from a few searches. Long mixes and radio streams are left out.
STARTER_SEARCHES = 6
STARTER_SONGS_PER_SEARCH = 6
STARTER_SONG_MS = (60_000, 12 * 60_000)
STARTER_SECONDS = 8
STARTER_MARK = {"createdBy": "welcome"}

# Suggestions while typing: so many searches per person within so many seconds.
SUGGESTIONS = 6
SEARCHES = 20
SEARCH_SECONDS = 10
# These actions change the queue and can be taken back. The page offers it for 8 seconds.
UNDOABLE = {"clear", "stop", "remove", "move", "shuffle", "play", "mood", "playlist-load"}
ADDING = {"play", "mood", "playlist-load"}
UNDO_SECONDS = 60
# Names and pictures from Discord. The bot itself keeps no members in memory.
PEOPLE_SECONDS = 3
KNOWN_FOR = 3600
UNKNOWN_FOR = 300
PEOPLE_PER_SERVER = 1000
LABELS = ("cover", "logo", "server")
# Gain for the 15 bands from 25 Hz to 16 kHz.
SOUNDS: Dict[str, List[float]] = {
    "bass": [0.25, 0.22, 0.16, 0.08, 0.03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "voice": [-0.2, -0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.15, 0.15, 0.1, 0, 0, -0.05],
    "night": [-0.25, -0.25, -0.2, -0.12, -0.06, 0, 0, 0, 0, 0, 0, -0.03, -0.06, -0.1, -0.15],
}


def _track(track: Any) -> Optional[Dict[str, Any]]:
    if track is None:
        return None
    requester = getattr(track, "requester", None)
    return {
        "title": getattr(track, "title", None) or "Unknown",
        "author": getattr(track, "author", None) or "",
        "duration": int(getattr(track, "duration", 0) or 0),
        "uri": getattr(track, "uri", None),
        "artworkUrl": getattr(track, "artwork_url", None),
        "source": getattr(track, "source_name", None),
        "requester": str(requester) if requester else None,
    }


class PanelService:
    """Carries out requests from the Control Panel."""

    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self.logger = logging.getLogger("VectoBeat.Panel")
        self._task: Optional[asyncio.Task[None]] = None
        self._people: Dict[int, Dict[int, Dict[str, Any]]] = {}
        self._searches: Dict[str, Deque[float]] = {}
        self._undo: Dict[Any, Dict[str, Any]] = {}
        self._tidied: Any = None
        self._actions: Dict[str, Callable[[discord.Guild, Dict[str, Any]], Awaitable[Any]]] = {
            "state": self._state,
            "play": self._play,
            "pause": self._pause,
            "resume": self._resume,
            "skip": self._skip,
            "stop": self._stop,
            "volume": self._volume,
            "seek": self._seek,
            "loop": self._loop,
            "shuffle": self._shuffle,
            "remove": self._remove,
            "move": self._move,
            "clear": self._clear,
            "restore": self._restore,
            "search": self._search,
            "mood": self._mood,
            "lyrics": self._lyrics,
            "sound": self._sound,
            "channel": self._channel,
            "label": self._label,
            "playlist-load": self._playlist_load,
            "history": self._history,
            "dj": self._dj,
            "dj-set": self._dj_set,
            "setup": self._setup,
            "setup-save": self._setup_save,
        }
        # Larger parts of the panel have a service of their own.
        self.library = PlaylistLibrary(self)
        self.schedule = ScheduleService(self)
        self.stats = ListeningStats(self)
        self.recap = RecapService(self, self.stats)
        self.rules = Rules(self)
        for part in (self.library, self.schedule, self.stats, self.recap, self.rules):
            self._actions.update(part.actions)
        self.stats.personal.update(self.rules.personal)

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        client = getattr(self.bot, "lavalink", None)
        if client:
            client.add_event_hooks(self)
        if self._task is None:
            self._task = asyncio.create_task(self._schedule_loop())

    async def close(self) -> None:
        if self._task is None:
            return
        self._task.cancel()
        try:
            await self._task
        except asyncio.CancelledError:
            pass
        self._task = None

    async def handle(self, guild_id: int, action: str, data: Dict[str, Any]) -> Any:
        """Run one action for one guild."""
        if action in self.stats.personal:
            try:
                return await self.stats.personal[action](data)
            except RedisError as exc:
                self.logger.error("Personal action %s failed: %s", action, exc)
                raise PanelError("storage_unavailable", 503) from exc
        handler = self._actions.get(action)
        if handler is None:
            raise PanelError("unknown_action", 404)
        guild = self.bot.get_guild(guild_id)
        if guild is None:
            raise PanelError("bot_not_on_server", 404)
        with seats.acting(self._seat(guild, data)):
            return await self._handle(handler, guild, action, data)

    def _seat(self, guild: discord.Guild, data: Dict[str, Any]) -> Any:
        """Return the bot the page has chosen, None for VectoBeat itself."""
        number = data.pop("player", None)
        if not number or str(number) == "1":
            return None
        chosen = self.bot.extras.by_number(number) if seats.extras(self.bot) else None
        if chosen is None or chosen.get_guild(guild.id) is None:
            raise PanelError("extra_bot_gone")
        return chosen

    async def _handle(self, handler: Any, guild: discord.Guild, action: str, data: Dict[str, Any]) -> Any:
        guild_id = guild.id
        player = self._find(guild) if action in UNDOABLE else None
        before = self._moment(player) if player is not None else None
        try:
            result = await handler(guild, data)
        except (RedisError, PlaylistStorageError) as exc:
            self.logger.error("Panel action %s failed for %s: %s", action, guild_id, exc)
            raise PanelError("storage_unavailable", 503) from exc
        if action in LOGGED_ACTIONS and str(data.get("actorId") or "").isdigit():
            await self.bot.dj_permissions.record_action(
                guild_id, SimpleNamespace(id=int(data["actorId"])), action, details="Control Panel"
            )
        token = self._remember(guild_id, action, player, before) if before else None
        return {**(result or {}), "undo": token} if token else result

    # ------------------------------------------------------------------ helpers
    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    def _find(self, guild: discord.Guild) -> Any:
        client = getattr(self.bot, "lavalink", None)
        return client.player_manager.get(guild.id) if client else None

    def _player(self, guild: discord.Guild, *, playing: bool = False) -> Any:
        player = self._find(guild)
        if player is None or not getattr(player, "is_connected", False):
            raise PanelError("not_connected")
        if playing and not visible_song(player):
            raise PanelError("nothing_playing")
        return player

    async def _look_up(self, guild: discord.Guild, user_ids: Iterable[int]) -> Dict[int, Dict[str, Any]]:
        """Name and picture of accounts. Discord is asked once an hour for each of them."""
        now = time.monotonic()
        known = self._people.setdefault(guild.id, {})
        wanted = set(user_ids)
        missing = [user_id for user_id in wanted if user_id not in known or known[user_id]["until"] < now][:100]
        if missing:
            if len(known) > PEOPLE_PER_SERVER:
                known.clear()
            found: Dict[int, Any] = {}
            try:
                query = guild.query_members(user_ids=missing, limit=100, cache=False)
                found = {member.id: member for member in await asyncio.wait_for(query, PEOPLE_SECONDS)}
            except Exception as exc:
                self.logger.debug("Could not look up people in guild %s: %r", guild.id, exc)
            for user_id in missing:
                member = found.get(user_id)
                known[user_id] = {
                    "name": member.display_name if member else None,
                    "avatar": str(member.display_avatar.url) if member else None,
                    "bot": bool(member and member.bot),
                    "until": now + (KNOWN_FOR if member else UNKNOWN_FOR),
                }
        return {user_id: known[user_id] for user_id in wanted if user_id in known}

    @staticmethod
    def _user_id(value: Any) -> int:
        return int(value) if str(value or "").isdigit() else 0

    def _listeners(self, channel: Any) -> int:
        """Count the people in a voice channel.

        The bot keeps no members in memory, so ``members`` is usually empty. The voice states
        are always there, but only this bot can be told apart from people in them.
        """
        if channel.members:
            return sum(1 for member in channel.members if not member.bot)
        return len(set(getattr(channel, "voice_states", {})) - seats.own_ids(self.bot))

    def _channels(self, guild: discord.Guild) -> List[Dict[str, Any]]:
        return [
            {"id": str(channel.id), "name": channel.name, "listeners": self._listeners(channel)}
            for channel in guild.voice_channels
        ]

    @staticmethod
    def _roles(guild: discord.Guild) -> List[discord.Role]:
        """Roles that can become a DJ role, highest first."""
        return [role for role in reversed(guild.roles) if not role.is_default() and not role.managed]

    async def _connect(self, guild: discord.Guild, channel_id: Any) -> Any:
        """Use the running player, or join the chosen channel, the usual one or the fullest one."""
        player = self._find(guild)
        if player is not None and getattr(player, "is_connected", False):
            return player
        channels = list(guild.voice_channels)
        channel = next((entry for entry in channels if str(entry.id) == str(channel_id)), None)
        if channel is None:
            wanted = str(self.bot.profile_manager.get(guild.id).home_channel_id)
            home = next((entry for entry in channels if str(entry.id) == wanted), None)
            # Where another bot of ours already plays, a second one would only be noise.
            taken = {row["channelId"] for row in self.bot.extras.board(guild)} if seats.extras(self.bot) else set()
            occupied = [entry for entry in channels if self._listeners(entry) and str(entry.id) not in taken]
            channel = home if home in occupied else max(occupied, key=self._listeners, default=home)
        if channel is None:
            raise PanelError("no_voice_channel")
        channel = seats.channel_here(channel)
        rights = channel.permissions_for(seats.here(guild).me)
        if not (rights.connect and rights.speak):
            raise PanelError("missing_permission")
        await channel.connect(cls=LavalinkVoiceClient, self_deaf=True)
        player = self.bot.lavalink.player_manager.create(guild.id)
        await player.set_volume(start_volume(self.bot, guild.id))
        return player

    # ------------------------------------------------------------------ undo
    @staticmethod
    def _moment(player: Any) -> Dict[str, Any]:
        return {"queue": list(player.queue), "current": player.current, "position": int(player.position or 0)}

    def _remember(self, guild_id: int, action: str, player: Any, before: Dict[str, Any]) -> Optional[str]:
        """Keep what the queue looked like. Returns the token for taking the last action back."""
        after = list(player.queue)
        # The first song starts at once, there is nothing to take back.
        if action in ADDING and not before["current"]:
            return None
        if action != "stop" and [id(track) for track in after] == [id(track) for track in before["queue"]]:
            return None
        token = uuid.uuid4().hex
        self._undo[seats.place(guild_id)] = {**before, "token": token, "action": action, "after": after, "until": time.monotonic() + UNDO_SECONDS}
        return token

    async def _restore(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        """Take the last change of the queue back, without touching what happened to it since."""
        entry = self._undo.get(seats.place(guild.id))
        if entry is None or entry["token"] != data.get("undo") or entry["until"] < time.monotonic():
            raise PanelError("undo_gone")
        player = self._player(guild)
        del self._undo[seats.place(guild.id)]
        now = list(player.queue)
        old_ids, after_ids, now_ids = ({id(track) for track in tracks} for tracks in (entry["queue"], entry["after"], now))
        played = after_ids - now_ids
        queue = [track for track in entry["queue"] if id(track) not in played]
        queue += [track for track in now if id(track) not in old_ids and id(track) not in after_ids]
        stopped = entry["current"] if entry["action"] == "stop" else None
        if stopped is not None and player.current:
            queue.insert(0, stopped)
        player.queue[:] = queue
        if stopped is not None and not player.current:
            await player.play(stopped, start_time=0 if getattr(stopped, "is_stream", False) else entry["position"])
        await self._publish(player, "restored")

    async def _publish(self, player: Any, reason: str) -> None:
        sync = getattr(self.bot, "queue_sync", None)
        if sync:
            await sync.publish_state(player.guild_id, player, reason)
        if session := getattr(self.bot, "session", None):
            session.changed(player.guild_id)

    async def _add(self, guild: discord.Guild, player: Any, tracks: List[Any], reason: str) -> int:
        """Queue as many tracks as the plan of this server allows."""
        tracks, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, tracks)
        if not tracks:
            raise PanelError("source_not_in_plan")
        capacity = await self.bot.server_settings.check_queue_capacity(
            guild.id, existing_tracks=len(player.queue), tracks_to_add=len(tracks)
        )
        accepted = tracks if capacity.allowed else tracks[: max(0, int(capacity.remaining))]
        if not accepted:
            raise PanelError("queue_full")
        for track in accepted:
            player.add(track)
        await arrange(self.bot, player)
        if accepted and not player.current and getattr(player, "starting", False) is not True:
            await player.play()
        await self._publish(player, reason)
        return len(accepted)

    # ------------------------------------------------------------------ player
    async def _state(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        player = self._find(guild)
        connected = player is not None and getattr(player, "is_connected", False)
        channel_id = str(player.channel_id) if connected and player.channel_id else None
        modes = {value: key for key, value in LOOP_MODES.items()}
        now_playing = _track(visible_song(player)) if connected else None
        queue = [entry for entry in (_track(track) for track in list(player.queue)[:200]) if entry] if connected else []
        channels = self._channels(guild)

        # Who listens, and who wished for which song.
        songs = ([now_playing] if now_playing else []) + queue
        here = next((channel for channel in guild.voice_channels if str(channel.id) == channel_id), None)
        voices = [user_id for user_id in getattr(here, "voice_states", {}) if user_id not in seats.own_ids(self.bot)]
        people = await self._look_up(guild, [*voices, *filter(None, (self._user_id(song["requester"]) for song in songs))])
        for song in songs:
            song["requesterName"] = people.get(self._user_id(song["requester"]), {}).get("name")
        listeners = [
            {"id": str(user_id), "name": person["name"], "avatar": person["avatar"]}
            for user_id, person in ((user_id, people.get(user_id, {"name": None, "avatar": None, "bot": False})) for user_id in voices)
            if not person["bot"]
        ]
        for channel in channels:
            if voices and channel["id"] == channel_id:
                channel["listeners"] = len(listeners)
        return {
            "connected": connected,
            "channelId": channel_id,
            "channels": channels,
            "listeners": listeners,
            "players": self.bot.extras.board(guild) if seats.extras(self.bot) else [],
            "label": await self._stored_label(guild),
            "firstSong": await celebrated(self._redis, guild.id),
            "sound": (player.fetch("panel_sound") or "off") if connected else "off",
            "volumeChosen": bool(self.bot.profile_manager.get(guild.id).volume_chosen),
            "paused": bool(player.paused) if connected else False,
            "volume": int(player.volume) if connected else None,
            "loop": modes.get(int(getattr(player, "loop", 0) or 0), "off") if connected else "off",
            "position": int(player.position or 0) if now_playing else 0,
            "nowPlaying": now_playing,
            "queue": queue,
            "queueLength": len(player.queue) if connected else 0,
        }

    async def _play(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
        if refused(query):
            raise PanelError("youtube_off")
        player = await self._connect(guild, data.get("channelId"))
        search = query if query.startswith(("http://", "https://")) else f"ytsearch:{query}"
        result = await self.bot.lavalink.get_tracks(search)
        tracks = list(result.tracks)
        if not tracks:
            raise PanelError("nothing_found", 404)
        is_playlist = str(getattr(result.load_type, "name", result.load_type)).upper().startswith("PLAYLIST")
        chosen = tracks if is_playlist else tracks[:1]
        requester = int(data["actorId"]) if str(data.get("actorId") or "").isdigit() else 0
        for track in chosen:
            track.requester = requester
        added = await self._add(guild, player, chosen, "tracks_added")
        return {"added": added, "title": chosen[0].title}

    def _check_pace(self, actor: Any) -> None:
        """Searching while typing is fine, a script is not."""
        now = time.monotonic()
        if len(self._searches) > 5000:
            self._searches.clear()
        recent = self._searches.setdefault(str(actor or ""), deque())
        while recent and recent[0] <= now - SEARCH_SECONDS:
            recent.popleft()
        if len(recent) >= SEARCHES:
            raise PanelError("too_fast", 429)
        recent.append(now)

    async def _search(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Suggestions while typing, or what is behind a link. Nothing is played."""
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
        self._check_pace(data.get("actorId"))
        if refused(query):
            raise PanelError("youtube_off")
        is_link = query.startswith(("http://", "https://"))
        cache = None if is_link else getattr(self.bot, "search_cache", None)
        cached = cache.get(f"ytsearch:{query}") if cache else None
        name = None
        is_playlist = False
        if cached:
            tracks = cached[1]
        else:
            result = await self.bot.lavalink.get_tracks(query if is_link else f"ytsearch:{query}")
            tracks = list(result.tracks)
            is_playlist = is_link and str(getattr(result.load_type, "name", result.load_type)).upper().startswith("PLAYLIST")
            name = getattr(getattr(result, "playlist_info", None), "name", None)
            if cache:
                cache.set(f"ytsearch:{query}", result)
        tracks, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, tracks)
        songs = [_track(track) for track in tracks[:SUGGESTIONS]]
        if not (is_playlist and tracks):
            return {"kind": "songs", "songs": songs}
        return {
            "kind": "playlist",
            "name": name or "",
            "count": len(tracks),
            "duration": sum(int(getattr(track, "duration", 0) or 0) for track in tracks),
            "songs": songs,
        }

    async def _mood(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """One tap on a mood: join and play a mix of songs. The website picks the search words."""
        queries = [str(query)[:100] for query in data.get("queries", [])]
        player = await self._connect(guild, data.get("channelId"))
        songs = await self._starter_songs(guild, queries)
        if not songs:
            raise PanelError("nothing_found", 404)
        random.shuffle(songs)  # NOSONAR: order of songs, not a secret
        for song in songs:
            song.requester = self._user_id(data.get("actorId"))
        added = await self._add(guild, player, songs, "tracks_added")
        return {"added": added, "title": songs[0].title}

    async def _lyrics(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        """Lines with their time in the song. No lines means that nobody has written them down yet."""
        track = self._player(guild, playing=True).current
        found = await self.bot.lyrics_service.fetch(
            title=track.title, artist=track.author, duration_ms=int(track.duration or 0) or None
        )
        return {
            "title": track.title,
            "source": found["source"] if found else None,
            "url": found["provider_url"] if found else None,
            "lines": [{"at": line["timestamp"], "text": line["text"]} for line in found["lines"]] if found else [],
        }

    async def _sound(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        mode = str(data.get("mode"))
        if mode != "off" and mode not in SOUNDS:
            raise PanelError("invalid_mode", 400)
        player = self._player(guild)
        if mode == "off":
            await player.remove_filter(lavalink.Equalizer)
        else:
            await player.set_filter(lavalink.Equalizer(list(SOUNDS[mode])))
        # The mastering of the server uses the same filter. The next song sets it again.
        player.store("adaptive_mastering_enabled", None if mode == "off" else self.bot.profile_manager.get(guild.id).adaptive_mastering)
        player.store("panel_sound", mode)
        await self._publish(player, "sound")

    async def _channel(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        channel = next((entry for entry in guild.voice_channels if str(entry.id) == str(data.get("channelId"))), None)
        if channel is None:
            raise PanelError("channel_missing")
        guild = seats.here(guild)
        rights = channel.permissions_for(guild.me)
        if not (rights.connect and rights.speak):
            raise PanelError("missing_permission")
        await guild.change_voice_state(channel=channel, self_deaf=True)
        await self._publish(player, "channel")

    async def _stored_label(self, guild: discord.Guild) -> str:
        """Picture in the middle of the record. The player also works while Redis is away."""
        try:
            label = await self._redis.hget(f"panel:look:{guild.id}", "label")
        except RedisError:
            label = None
        return label if label in LABELS else LABELS[0]

    async def _label(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        if data.get("value") not in LABELS:
            raise PanelError("invalid_mode", 400)
        await self._redis.hset(f"panel:look:{guild.id}", "label", data["value"])

    async def _pause(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild, playing=True)
        await player.set_pause(True)
        await self._publish(player, "paused")

    async def _resume(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild, playing=True)
        await player.set_pause(False)
        await self._publish(player, "resumed")

    async def _check_skip(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        """Hold team members of the panel to the server's rule. Who manages the server may always skip."""
        if not data.get("teamMember"):
            return
        mode = await self.bot.server_settings.skip_mode(guild.id)
        if mode not in ("vote", "dj"):
            return
        user_id = int(data.get("actorId") or 0)
        try:
            member = guild.get_member(user_id) or await guild.fetch_member(user_id)
        except discord.HTTPException:
            member = None
        if member is None or not self.bot.dj_permissions.is_dj(guild.id, member):
            raise PanelError("skip_by_vote" if mode == "vote" else "skip_dj_only", 403)

    async def _skip(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        await self._check_skip(guild, data)
        player = self._player(guild, playing=True)
        await player.skip()
        await self._publish(player, "skipped")

    async def _stop(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild)
        if quiz := player.fetch("quiz"):
            quiz.end(restore=False)
        player.queue.clear()
        await player.stop()
        if session := getattr(self.bot, "session", None):
            session.stopped(player)
        await self._publish(player, "stopped")

    async def _volume(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        await player.set_volume(max(0, min(200, int(data.get("value", 100)))))
        await self._publish(player, "volume")

    async def _seek(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild, playing=True)
        await player.seek(max(0, min(int(data.get("position", 0)), int(player.current.duration or 0))))

    async def _loop(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        mode = LOOP_MODES.get(str(data.get("mode")))
        if mode is None:
            raise PanelError("invalid_mode", 400)
        self._player(guild).set_loop(mode)

    async def _shuffle(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild)
        random.shuffle(player.queue)  # NOSONAR: order of songs, not a secret
        await self._publish(player, "shuffled")

    def _index(self, player: Any, value: Any) -> int:
        index = int(value)
        if not 0 <= index < len(player.queue):
            raise PanelError("queue_changed")
        return index

    async def _remove(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        index = self._index(player, data.get("index", -1))
        # The queue may have moved on since the page was drawn.
        if data.get("title") and player.queue[index].title != data["title"]:
            raise PanelError("queue_changed")
        player.queue.pop(index)
        await self._publish(player, "removed")

    async def _move(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        source = self._index(player, data.get("from", -1))
        if data.get("title") and player.queue[source].title != data["title"]:
            raise PanelError("queue_changed")
        target = self._index(player, data.get("to", -1))
        player.queue.insert(target, player.queue.pop(source))
        await self._publish(player, "moved")

    async def _clear(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild)
        player.queue.clear()
        await self._publish(player, "cleared")

    # ------------------------------------------------------------------ playlists
    @staticmethod
    def _name(data: Dict[str, Any]) -> str:
        name = str(data.get("name") or "").strip()[:50]
        if not name or ":" in name:
            raise PanelError("invalid_name", 400)
        return name

    async def _playlist_load(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        tracks, _meta = await self.bot.playlist_service.load_playlist(guild.id, self._name(data))
        if not tracks:
            raise PanelError("playlist_empty", 404)
        player = await self._connect(guild, data.get("channelId"))
        return {"added": await self._add(guild, player, tracks, "playlist_loaded")}

    # ------------------------------------------------------------------ history
    @lavalink.listener(lavalink.events.TrackStartEvent)
    async def on_track_start(self, event: lavalink.events.TrackStartEvent) -> None:
        entry = _track(getattr(event, "track", None))
        # The songs of a quiz are nobody's wish, and the website must not show the answer.
        if entry is None or getattr(event.player, "fetch", lambda _key: None)("quiz"):
            return
        guild_id = int(event.player.guild_id)
        now = datetime.now(timezone.utc)
        # "encoded" lets a playlist be made of an evening without searching every song again.
        entry.update({"playedAt": now.isoformat(), "encoded": getattr(event.track, "track", None), "identifier": getattr(event.track, "identifier", None)})
        key = f"panel:history:{guild_id}"
        try:
            await self.stats.started(guild_id, entry, now, again=continues(event.track))
            if continues(event.track):
                return
            await self._redis.lpush(key, json.dumps(entry))
            await self._redis.ltrim(key, 0, HISTORY_LENGTH - 1)
        except RedisError as exc:
            self.logger.debug("History entry not stored: %s", exc)

    @lavalink.listener(lavalink.events.TrackEndEvent)
    async def on_track_end(self, event: lavalink.events.TrackEndEvent) -> None:
        try:
            await self.stats.ended(int(event.player.guild_id))
        except RedisError as exc:
            self.logger.debug("Playing time not stored: %s", exc)

    async def stored_history(self, guild_id: int) -> List[Dict[str, Any]]:
        """Return the last songs of a server, newest first."""
        rows = await self._redis.lrange(f"panel:history:{guild_id}", 0, HISTORY_LENGTH - 1)
        return [json.loads(row) for row in rows]

    async def _history(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        entries = [
            {key: value for key, value in entry.items() if key not in ("encoded", "identifier")}
            for entry in await self.stored_history(guild.id)
        ]
        people = await self._look_up(guild, filter(None, (self._user_id(entry.get("requester")) for entry in entries)))
        for entry in entries:
            entry["requesterName"] = people.get(self._user_id(entry.get("requester")), {}).get("name")
        return entries

    # ------------------------------------------------------------------ DJ roles
    async def _dj(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        manager = self.bot.dj_permissions
        config = manager.config(guild.id)
        log = list(reversed(config.audit))[:30]
        people = await self._look_up(guild, filter(None, (self._user_id(entry.get("user_id")) for entry in log)))
        return {
            "selected": [str(role_id) for role_id in config.roles],
            "roles": [
                {"id": str(role.id), "name": role.name, "colour": str(role.colour), "members": len(role.members)}
                for role in self._roles(guild)
            ],
            "log": [
                {**entry, "user": people.get(self._user_id(entry.get("user_id")), {}).get("name")}
                for entry in log
            ],
        }

    async def _dj_set(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        known = {role.id for role in guild.roles}
        wanted = [int(role_id) for role_id in data.get("roles", []) if str(role_id).isdigit()]
        await self.bot.dj_permissions.set_roles(guild.id, [role_id for role_id in wanted if role_id in known])
        return await self._dj(guild, data)

    # ------------------------------------------------------------------ first setup (/welcome on the website)
    async def _setup(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        profile = self.bot.profile_manager.get(guild.id)
        return {
            "channels": self._channels(guild),
            "homeChannelId": profile.home_channel_id or None,
            "roles": [{"id": str(role.id), "name": role.name, "colour": str(role.colour)} for role in self._roles(guild)],
            "djRoles": [str(role_id) for role_id in self.bot.dj_permissions.config(guild.id).roles],
            "volume": profile.default_volume,
            "autoplay": profile.autoplay,
        }

    async def _setup_save(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store the answers. A missing key is a skipped question and changes nothing."""
        changes: Dict[str, Any] = {}
        if "channelId" in data:
            channel_id = str(data["channelId"] or "")
            if channel_id and not any(str(channel.id) == channel_id for channel in guild.voice_channels):
                raise PanelError("channel_missing")
            changes["home_channel_id"] = channel_id
        if "volume" in data:
            changes["volume"] = int(data["volume"])
        if "autoplay" in data:
            changes["autoplay"] = bool(data["autoplay"])
        roles: Optional[List[int]] = None
        if "djRoles" in data:
            wanted = {str(role_id) for role_id in data["djRoles"]}
            roles = [role.id for role in self._roles(guild) if str(role.id) in wanted]
            if not roles or len(roles) != len(wanted):
                raise PanelError("role_missing")

        # Everything is checked. From here on it is written.
        if roles is not None:
            await self.bot.dj_permissions.set_roles(guild.id, roles)
        if changes:
            await self.bot.profile_manager.update(guild.id, **changes)
        player = self._find(guild)
        if player is not None and "autoplay" in changes:
            player.store("autoplay_enabled", changes["autoplay"])
        wish = data.get("playlist")
        return {"playlist": await self._starter_playlist(guild, wish, data) if isinstance(wish, dict) else None}

    async def _starter_playlist(self, guild: discord.Guild, wish: Dict[str, Any], data: Dict[str, Any]) -> Dict[str, Any]:
        """Search songs and save them. A failure is reported, the other answers stay stored."""
        name = self._name(wish)
        service = self.bot.playlist_service
        try:
            existing, meta = await service.load_playlist(guild.id, name)
            if existing and (meta or {}).get("createdBy") != STARTER_MARK["createdBy"]:
                return {"name": name, "status": "kept", "count": len(existing)}
            songs = await self._starter_songs(guild, [str(query)[:100] for query in wish.get("queries", [])])
            if songs:
                requester = int(data["actorId"]) if str(data.get("actorId") or "").isdigit() else 0
                for song in songs:
                    song.requester = requester
                count = await service.save_playlist(guild.id, name, songs, metadata=dict(STARTER_MARK))
                return {"name": name, "status": "saved", "count": count}
        except PlaylistStorageError as exc:
            self.logger.error("Starter playlist not stored for %s: %s", guild.id, exc)
        return {"name": name, "status": "failed", "count": 0}

    async def _starter_songs(self, guild: discord.Guild, queries: List[str]) -> List[Any]:
        async def search(query: str) -> List[Any]:
            try:
                result = await asyncio.wait_for(self.bot.lavalink.get_tracks(f"ytsearch:{query}"), STARTER_SECONDS)
            except Exception as exc:
                self.logger.warning("Starter search failed for %s: %r", guild.id, exc)
                return []
            shortest, longest = STARTER_SONG_MS
            fitting = [
                song for song in result.tracks
                if not getattr(song, "is_stream", False) and shortest <= int(song.duration or 0) <= longest
            ]
            return fitting[:STARTER_SONGS_PER_SEARCH]

        found = await asyncio.gather(*(search(query) for query in queries[:STARTER_SEARCHES]))
        songs = {song.identifier: song for group in found for song in group}
        allowed, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, list(songs.values()))
        return allowed

    # ------------------------------------------------------------------ messages in a text channel
    @staticmethod
    def _may_write(guild: discord.Guild, channel: Any) -> bool:
        rights = channel.permissions_for(guild.me)
        return bool(rights.view_channel and rights.send_messages and rights.embed_links)

    def text_channels(self, guild: discord.Guild) -> List[Dict[str, str]]:
        """Return the text channels the bot may write in."""
        return [{"id": str(channel.id), "name": channel.name} for channel in guild.text_channels if self._may_write(guild, channel)]

    def check_text_channel(self, guild: discord.Guild, channel_id: Any) -> Any:
        channel = next((entry for entry in guild.text_channels if str(entry.id) == str(channel_id)), None)
        if channel is None:
            raise PanelError("text_channel_missing")
        if not self._may_write(guild, channel):
            raise PanelError("may_not_write")
        return channel

    async def write(self, guild: discord.Guild, channel_id: Any, **message: Any) -> bool:
        """Post a message that nobody asked for in this moment. It pings nobody, and a failure is only logged."""
        try:
            channel = self.check_text_channel(guild, channel_id)
            await channel.send(allowed_mentions=discord.AllowedMentions.none(), **message)
            return True
        except (PanelError, discord.HTTPException) as exc:
            self.logger.warning("Message not posted in %s: %s", guild.id, exc)
            return False

    # ------------------------------------------------------------------ what happens by itself
    async def run_due(self, now: datetime) -> int:
        """Start what is planned for this minute, follow the rules and post recaps. Returns how many starts there were."""
        started = await self.schedule.run_all(now)
        if self._tidied != (now.date(), now.hour):
            for guild in list(self.bot.guilds):
                await self.stats.forget_requesters(guild.id, now)
            self._tidied = (now.date(), now.hour)
        for guild in list(self.bot.guilds):
            for name, part in (("Rules", self.rules), ("Recap", self.recap)):
                try:
                    await part.run(guild, now)
                except RedisError:
                    raise
                except Exception:
                    self.logger.exception("%s failed for %s", name, guild.id)
        return started

    async def _schedule_loop(self) -> None:
        while True:
            await asyncio.sleep(20)
            try:
                await self.run_due(datetime.now(timezone.utc))
            except RedisError as exc:
                self.logger.warning("Schedule check failed: %s", exc)
            except Exception:  # keep the loop alive for the next minute
                self.logger.exception("Schedule check failed")
