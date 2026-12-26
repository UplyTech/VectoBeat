"""Music control for the website: player, queue, playlists, history, schedule and DJ roles.

The website checks who may do what before it calls the bot, and the status API
key protects the route. This service only does what a slash command could do.
"""

from __future__ import annotations

import asyncio
import json
import logging
import random
import uuid
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any, Awaitable, Callable, Dict, List, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import discord
import lavalink
from redis import RedisError

from src.services.lavalink_service import LavalinkVoiceClient
from src.services.playlist_service import PlaylistStorageError
from src.services.profile_service import start_volume

HISTORY_LENGTH = 200
SCHEDULE_LIMIT = 25
# Shown in the DJ log, next to the same actions from Discord.
LOGGED_ACTIONS = {"skip", "stop", "clear", "remove", "move", "shuffle", "playlist-load"}
LOOP_MODES = {"off": 0, "track": 1, "queue": 2}
# Playlist for a new server, made from a few searches. Long mixes and radio streams are left out.
STARTER_SEARCHES = 6
STARTER_SONGS_PER_SEARCH = 6
STARTER_SONG_MS = (60_000, 12 * 60_000)
STARTER_SECONDS = 8
STARTER_MARK = {"createdBy": "welcome"}


class PanelError(Exception):
    """A request that cannot be carried out. ``code`` is shown to the website."""

    def __init__(self, code: str, status: int = 409) -> None:
        super().__init__(code)
        self.code = code
        self.status = status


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
            "playlists": self._playlists,
            "playlist-save": self._playlist_save,
            "playlist-load": self._playlist_load,
            "playlist-delete": self._playlist_delete,
            "history": self._history,
            "dj": self._dj,
            "dj-set": self._dj_set,
            "schedule": self._schedule,
            "schedule-save": self._schedule_save,
            "schedule-delete": self._schedule_delete,
            "setup": self._setup,
            "setup-save": self._setup_save,
        }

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
        handler = self._actions.get(action)
        if handler is None:
            raise PanelError("unknown_action", 404)
        guild = self.bot.get_guild(guild_id)
        if guild is None:
            raise PanelError("bot_not_on_server", 404)
        try:
            result = await handler(guild, data)
        except (RedisError, PlaylistStorageError) as exc:
            self.logger.error("Panel action %s failed for %s: %s", action, guild_id, exc)
            raise PanelError("storage_unavailable", 503) from exc
        if action in LOGGED_ACTIONS and str(data.get("actorId") or "").isdigit():
            await self.bot.dj_permissions.record_action(
                guild_id, SimpleNamespace(id=int(data["actorId"])), action, details="Control Panel"
            )
        return result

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
        if playing and not player.current:
            raise PanelError("nothing_playing")
        return player

    def _listeners(self, channel: Any) -> int:
        """Count the people in a voice channel.

        The bot keeps no members in memory, so ``members`` is usually empty. The voice states
        are always there, but only this bot can be told apart from people in them.
        """
        if channel.members:
            return sum(1 for member in channel.members if not member.bot)
        return sum(1 for user_id in getattr(channel, "voice_states", {}) if user_id != self.bot.user.id)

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
            occupied = [entry for entry in channels if self._listeners(entry)]
            channel = home if home in occupied else max(occupied, key=self._listeners, default=home)
        if channel is None:
            raise PanelError("no_voice_channel")
        rights = channel.permissions_for(guild.me)
        if not (rights.connect and rights.speak):
            raise PanelError("missing_permission")
        await channel.connect(cls=LavalinkVoiceClient, self_deaf=True)
        player = self.bot.lavalink.player_manager.create(guild.id)
        await player.set_volume(start_volume(self.bot, guild.id))
        return player

    async def _publish(self, player: Any, reason: str) -> None:
        sync = getattr(self.bot, "queue_sync", None)
        if sync:
            await sync.publish_state(player.guild_id, player, reason)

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
        if accepted and not player.current:
            await player.play()
        await self._publish(player, reason)
        return len(accepted)

    # ------------------------------------------------------------------ player
    async def _state(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        player = self._find(guild)
        connected = player is not None and getattr(player, "is_connected", False)
        channel_id = str(player.channel_id) if connected and player.channel_id else None
        modes = {value: key for key, value in LOOP_MODES.items()}
        return {
            "connected": connected,
            "channelId": channel_id,
            "channels": self._channels(guild),
            "paused": bool(player.paused) if connected else False,
            "volume": int(player.volume) if connected else None,
            "loop": modes.get(int(getattr(player, "loop", 0) or 0), "off") if connected else "off",
            "position": int(player.position or 0) if connected and player.current else 0,
            "nowPlaying": _track(player.current) if connected else None,
            "queue": [_track(track) for track in list(player.queue)[:200]] if connected else [],
            "queueLength": len(player.queue) if connected else 0,
        }

    async def _play(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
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
        player.queue.clear()
        await player.stop()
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

    async def _playlists(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        service = self.bot.playlist_service
        result = []
        for name in await service.list_playlists(guild.id):
            tracks, _meta = await service.load_playlist(guild.id, name)
            result.append(
                {
                    "name": name,
                    "count": len(tracks),
                    "duration": sum(int(track.duration or 0) for track in tracks),
                    "tracks": [_track(track) for track in tracks[:100]],
                }
            )
        return result

    async def _playlist_save(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        name = self._name(data)
        player = self._player(guild)
        tracks = ([player.current] if player.current else []) + list(player.queue)
        if not tracks:
            raise PanelError("nothing_playing")
        return {"count": await self.bot.playlist_service.save_playlist(guild.id, name, tracks)}

    async def _playlist_load(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        tracks, _meta = await self.bot.playlist_service.load_playlist(guild.id, self._name(data))
        if not tracks:
            raise PanelError("playlist_empty", 404)
        player = await self._connect(guild, data.get("channelId"))
        return {"added": await self._add(guild, player, tracks, "playlist_loaded")}

    async def _playlist_delete(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        if not await self.bot.playlist_service.delete_playlist(guild.id, self._name(data)):
            raise PanelError("playlist_missing", 404)

    # ------------------------------------------------------------------ history
    @lavalink.listener(lavalink.events.TrackStartEvent)
    async def on_track_start(self, event: lavalink.events.TrackStartEvent) -> None:
        entry = _track(getattr(event, "track", None))
        if entry is None:
            return
        entry["playedAt"] = datetime.now(timezone.utc).isoformat()
        key = f"panel:history:{event.player.guild_id}"
        try:
            await self._redis.lpush(key, json.dumps(entry))
            await self._redis.ltrim(key, 0, HISTORY_LENGTH - 1)
        except RedisError as exc:
            self.logger.debug("History entry not stored: %s", exc)

    async def _history(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        rows = await self._redis.lrange(f"panel:history:{guild.id}", 0, HISTORY_LENGTH - 1)
        entries = [json.loads(row) for row in rows]
        for entry in entries:
            entry["requesterName"] = self._member_name(guild, entry.get("requester"))
        return entries

    @staticmethod
    def _member_name(guild: discord.Guild, user_id: Any) -> Optional[str]:
        member = guild.get_member(int(user_id)) if str(user_id or "").isdigit() else None
        return member.display_name if member else None

    # ------------------------------------------------------------------ DJ roles
    async def _dj(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        manager = self.bot.dj_permissions
        config = manager.config(guild.id)
        return {
            "selected": [str(role_id) for role_id in config.roles],
            "roles": [
                {"id": str(role.id), "name": role.name, "colour": str(role.colour), "members": len(role.members)}
                for role in self._roles(guild)
            ],
            "log": [
                {**entry, "user": self._member_name(guild, entry.get("user_id"))}
                for entry in list(reversed(config.audit))[:30]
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

    # ------------------------------------------------------------------ schedule
    @staticmethod
    def _schedule_key(guild_id: int) -> str:
        return f"panel:schedule:{guild_id}"

    async def _schedule(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        rows = await self._redis.hvals(self._schedule_key(guild.id))
        return sorted((json.loads(row) for row in rows), key=lambda entry: (entry["time"], entry["id"]))

    async def _schedule_save(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        key = self._schedule_key(guild.id)
        entry_id = str(data.get("id") or uuid.uuid4().hex[:12])[:12]
        if not await self._redis.hexists(key, entry_id) and await self._redis.hlen(key) >= SCHEDULE_LIMIT:
            raise PanelError("schedule_full")
        days = sorted({int(day) for day in data.get("days", []) if str(day) in "0123456" and str(day)})
        try:
            time = datetime.strptime(str(data.get("time")), "%H:%M").strftime("%H:%M")
            zone = str(ZoneInfo(str(data.get("timezone") or "Europe/Berlin")))
        except (ValueError, ZoneInfoNotFoundError) as exc:
            raise PanelError("invalid_time", 400) from exc
        channel_id = str(data.get("channelId") or "")
        if not days or not any(str(channel.id) == channel_id for channel in guild.voice_channels):
            raise PanelError("schedule_incomplete", 400)
        entry = {
            "id": entry_id,
            "playlist": self._name({"name": data.get("playlist")}),
            "days": days,
            "time": time,
            "timezone": zone,
            "channelId": channel_id,
            "enabled": bool(data.get("enabled", True)),
        }
        await self._redis.hset(key, entry_id, json.dumps(entry))
        return entry

    async def _schedule_delete(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        await self._redis.hdel(self._schedule_key(guild.id), str(data.get("id") or ""))

    @staticmethod
    def is_due(entry: Dict[str, Any], now: datetime) -> bool:
        """True during the minute an entry is meant for, in the entry's own time zone."""
        local = now.astimezone(ZoneInfo(entry["timezone"]))
        return bool(entry["enabled"]) and local.weekday() in entry["days"] and local.strftime("%H:%M") == entry["time"]

    async def run_due(self, now: datetime) -> int:
        """Start every scheduled playlist of this minute once. Returns how many were started."""
        started = 0
        for guild in list(self.bot.guilds):
            for entry in await self._schedule(guild, {}):
                if not self.is_due(entry, now):
                    continue
                marker = f"panel:ran:{guild.id}:{entry['id']}:{now.strftime('%Y%m%d%H%M')}"
                if not await self._redis.set(marker, "1", nx=True, ex=300):
                    continue
                try:
                    await self._playlist_load(guild, {"name": entry["playlist"], "channelId": entry["channelId"]})
                    started += 1
                except (PanelError, PlaylistStorageError, discord.DiscordException) as exc:
                    self.logger.warning("Scheduled playlist failed for %s: %s", guild.id, exc)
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
