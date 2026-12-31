"""Playlists in the Control Panel: edit together, take over from a link, share with other servers.

Several people may edit the same playlist at once. The page therefore never sends a whole list back.
It sends one change that names its songs by ID, and the change is applied to the latest version in a
transaction. Nothing that somebody else has done in the meantime gets lost.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import secrets
import time
import uuid
from datetime import datetime, timezone
from typing import Any, Callable, Dict, Iterable, List, Optional, Set, Tuple
from urllib.parse import urlparse

import discord
from redis import WatchError

from src.services.panel_errors import PanelError
from src.services.playlist_service import PLAYLIST_STORAGE_LIMITS, PlaylistService
from src.utils.tracks import load_kind, visible_song
from src.utils.youtube import refused, youtube_enabled

MAX_SONGS = 2000
SONGS_IN_LIST = 100
UNDO_SECONDS = 600
SHARE_SECONDS = 30 * 24 * 3600
# Without characters that look alike.
CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
CODE_LENGTH = 10
EVENING_SONGS = 200
LOOKUPS_AT_ONCE = 6
# The website waits 12 seconds for an answer.
LOOKUP_SECONDS = 9
SOURCES_SECONDS = 600
# Service, its hosts and the name of the Lavalink source that can read it.
SERVICES: Tuple[Tuple[str, str, str], ...] = (
    ("spotify", r"(open|play)\.spotify\.com|spotify\.(link|app\.link)", "spotify"),
    ("youtube", r"((www|m|music)\.)?youtube\.com|youtu\.be", "youtube"),
    ("applemusic", r"(geo\.)?(music|itunes)\.apple\.com", "applemusic"),
    ("deezer", r"((www|link)\.)?deezer\.com|deezer\.page\.link", "deezer"),
    ("soundcloud", r"((www|m|on)\.)?soundcloud\.com", "soundcloud"),
    ("tidal", r"((www|listen)\.)?tidal\.com", "tidal"),
    ("bandcamp", r"([\w-]+\.)?bandcamp\.com", "bandcamp"),
    ("amazonmusic", r"music\.amazon\.[a-z.]+", "amazonmusic"),
)


def service_of(url: str) -> Optional[Tuple[str, str]]:
    """Return the service behind a link and its Lavalink source, or None for any other address."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return None
    host = (parsed.hostname or "").lower()
    return next(((name, source) for name, hosts, source in SERVICES if re.fullmatch(hosts, host)), None)


def _read(raw: str) -> Dict[str, Any]:
    """Return a stored playlist with an ID for every song. The oldest ones are plain lists."""
    data = json.loads(raw)
    if isinstance(data, list):
        data = {"tracks": data}
    songs = [song for song in data.get("tracks") or [] if isinstance(song, dict) and song.get("info")]
    for song in songs:
        song.setdefault("id", _new_id())
    return {**data, "tracks": songs, "meta": data.get("meta") or {}}


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


def _length(songs: Iterable[Dict[str, Any]]) -> int:
    return sum(int(song["info"].get("length") or 0) for song in songs if not song["info"].get("isStream"))


def _shown(song: Dict[str, Any]) -> Dict[str, Any]:
    info = song["info"]
    return {
        "id": song["id"],
        "title": info.get("title") or "Unknown",
        "author": info.get("author") or "",
        "duration": int(info.get("length") or 0),
        "uri": info.get("uri"),
        "artworkUrl": info.get("artworkUrl"),
        "source": info.get("sourceName"),
        "requester": str(song["requester"]) if song.get("requester") else None,
    }


class PlaylistLibrary:
    """Everything the page about playlists can do."""

    def __init__(self, panel: Any) -> None:
        self.panel = panel
        self.bot = panel.bot
        self.logger = logging.getLogger("VectoBeat.Playlists")
        self._sources: Tuple[float, Optional[Set[str]]] = (0.0, None)
        self.actions = {
            "playlists": self.overview,
            "playlist": self.one,
            "playlist-save": self.save_queue,
            "playlist-edit": self.edit,
            "playlist-delete": self.delete,
            "playlist-undo": self.undo,
            "playlist-from-evening": self.from_evening,
            "playlist-share": self.share,
            "playlist-import": self.take_over,
            "playlist-sources": self.sources,
        }

    @property
    def _redis(self) -> Any:
        return self.panel._redis

    # ------------------------------------------------------------------ reading
    async def _all(self, guild_id: int) -> Dict[str, Dict[str, Any]]:
        found = {}
        for name in await self.bot.playlist_service.list_playlists(guild_id):
            raw = await self._redis.get(PlaylistService._key(guild_id, name))
            if raw:
                found[name] = _read(raw)
        return found

    async def lengths(self, guild_id: int) -> Dict[str, int]:
        """Return how long each playlist runs, in milliseconds."""
        return {name: _length(data["tracks"]) for name, data in (await self._all(guild_id)).items()}

    async def _describe(self, guild: discord.Guild, lists: Dict[str, Dict[str, Any]], limit: Optional[int]) -> List[Dict[str, Any]]:
        changes = [data["meta"].get("change") or {} for data in lists.values()]
        people = await self.panel._look_up(guild, filter(None, (self.panel._user_id(change.get("by")) for change in changes)))
        result = []
        for (name, data), change in zip(lists.items(), changes):
            person = people.get(self.panel._user_id(change.get("by")), {}).get("name")
            result.append({
                "name": name,
                "title": data["meta"].get("title") or name,
                "count": len(data["tracks"]),
                "duration": _length(data["tracks"]),
                "tracks": [_shown(song) for song in data["tracks"][:limit]],
                "change": {**{key: value for key, value in change.items() if key != "by"}, "name": person} if change else None,
                "linked": bool(data["meta"].get("sync")),
            })
        return result

    async def overview(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        return await self._describe(guild, await self._all(guild.id), SONGS_IN_LIST)

    async def one(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Return a playlist with all songs. Songs without an ID get theirs now, so that a change can name them."""
        name = self.panel._name(data).lower()
        key = PlaylistService._key(guild.id, name)
        raw = await self._redis.get(key)
        if not raw:
            raise PanelError("playlist_missing", 404)
        playlist = _read(raw)
        stored = json.loads(raw)
        songs = stored if isinstance(stored, list) else stored.get("tracks") or []
        if any(not isinstance(song, dict) or "id" not in song for song in songs):
            playlist = await self._change(guild.id, name, lambda _playlist: None)
        return (await self._describe(guild, {name: playlist}, None))[0]

    # ------------------------------------------------------------------ writing
    def _changed(self, playlist: Dict[str, Any], data: Dict[str, Any], what: str, count: int = 0, title: str = "") -> None:
        """Note who did what last. A list that follows a link stops doing so, or the next load would undo the change."""
        playlist["meta"].pop("sync", None)
        playlist["meta"]["change"] = {
            "by": str(data.get("actorId") or ""), "at": datetime.now(timezone.utc).isoformat(), "what": what, "count": count, "title": title,
        }

    async def _change(self, guild_id: int, name: str, change: Callable[[Dict[str, Any]], None]) -> Dict[str, Any]:
        """Apply a change to the latest version. If somebody was faster, it is applied again to theirs."""
        key = PlaylistService._key(guild_id, name)
        async with self._redis.pipeline(transaction=True) as pipe:
            for _attempt in range(20):
                await pipe.watch(key)
                raw = await pipe.get(key)
                if not raw:
                    raise PanelError("playlist_missing", 404)
                playlist = _read(raw)
                change(playlist)
                pipe.multi()
                pipe.set(key, json.dumps(playlist))
                try:
                    await pipe.execute()
                    return playlist
                except WatchError:
                    continue
        raise PanelError("playlist_busy")

    async def _check_room(self, guild_id: int) -> None:
        settings = await self.bot.server_settings.get_settings(guild_id)
        limit = PLAYLIST_STORAGE_LIMITS.get(str(settings.tier or "free").lower(), PLAYLIST_STORAGE_LIMITS["starter"])
        if len(await self.bot.playlist_service.list_playlists(guild_id)) >= limit:
            raise PanelError("playlist_limit")

    async def _create(
        self, guild_id: int, title: str, songs: List[Dict[str, Any]], data: Dict[str, Any], what: str, *, free_name: bool = False
    ) -> str:
        """Store a new playlist. With ``free_name`` a number is added when the name is taken. Returns the name."""
        await self._check_room(guild_id)
        if len(songs) > MAX_SONGS:
            songs = songs[:MAX_SONGS]
        for number in range(1, 100 if free_name else 2):
            tried = title if number == 1 else f"{title[:46]} {number}"
            playlist = {"tracks": [{**song, "id": _new_id()} for song in songs], "meta": {"title": tried}}
            self._changed(playlist, data, what, len(songs))
            if await self._redis.set(PlaylistService._key(guild_id, tried), json.dumps(playlist), nx=True):
                return tried.lower()
        raise PanelError("playlist_exists")

    async def save_queue(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store what is playing, or with ``empty`` a playlist to fill by hand."""
        title = self.panel._name(data)
        songs: List[Any] = []
        if not data.get("empty"):
            player = self.panel._player(guild)
            current = visible_song(player)
            songs = ([current] if current else []) + list(player.queue)
            if not songs:
                raise PanelError("nothing_playing")
        name = await self._create(guild.id, title, PlaylistService._serialise(songs), data, "created")
        return {"name": name, "title": title, "count": len(songs)}

    async def _remember(self, guild_id: int, **step: Any) -> str:
        """Keep the way back for a while. Returns the token for ``playlist-undo``."""
        token = uuid.uuid4().hex
        await self._redis.set(f"panel:playlist-undo:{guild_id}:{token}", json.dumps(step), ex=UNDO_SECONDS)
        return token

    async def edit(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        steps = {"add": self._add, "remove": self._remove, "move": self._move, "rename": self._rename}
        step = steps.get(str(data.get("op")))
        if step is None:
            raise PanelError("invalid_mode", 400)
        return await step(guild, self.panel._name(data).lower(), data)

    async def _add(self, guild: discord.Guild, name: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Add what is behind a search or a link. Songs of a link to a playlist all come along."""
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
        songs, _title, left_out = await self._load(guild, query, data)
        songs = [{**song, "id": _new_id()} for song in songs]

        def add(playlist: Dict[str, Any]) -> None:
            room = MAX_SONGS - len(playlist["tracks"])
            if room <= 0:
                raise PanelError("playlist_full")
            del songs[room:]
            playlist["tracks"].extend(songs)
            self._changed(playlist, data, "added", len(songs), songs[0]["info"].get("title") or "")

        await self._change(guild.id, name, add)
        undo = await self._remember(guild.id, op="remove", name=name, ids=[song["id"] for song in songs])
        return {"added": len(songs), "title": songs[0]["info"].get("title"), "leftOut": left_out, "undo": undo}

    async def _remove(self, guild: discord.Guild, name: str, data: Dict[str, Any]) -> Dict[str, Any]:
        wanted = {str(song_id) for song_id in data.get("ids") or []}
        gone: List[Dict[str, Any]] = []

        def remove(playlist: Dict[str, Any]) -> None:
            songs = playlist["tracks"]
            # Each song remembers the next one that stays, so that it comes back to the same place.
            gone.clear()
            following: Optional[str] = None
            for song in reversed(songs):
                if song["id"] in wanted:
                    gone.insert(0, {"song": song, "before": following})
                else:
                    following = song["id"]
            if not gone:
                raise PanelError("playlist_changed")
            playlist["tracks"] = [song for song in songs if song["id"] not in wanted]
            self._changed(playlist, data, "removed", len(gone), gone[0]["song"]["info"].get("title") or "")

        await self._change(guild.id, name, remove)
        return {"removed": len(gone), "undo": await self._remember(guild.id, op="insert", name=name, songs=gone)}

    async def _move(self, guild: discord.Guild, name: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Put a song in front of another one, or at the end without ``before``."""
        song_id, before = str(data.get("id")), data.get("before")
        old: Dict[str, Optional[str]] = {}

        def move(playlist: Dict[str, Any]) -> None:
            songs = playlist["tracks"]
            index = next((place for place, song in enumerate(songs) if song["id"] == song_id), None)
            if index is None:
                raise PanelError("playlist_changed")
            old["before"] = songs[index + 1]["id"] if index + 1 < len(songs) else None
            song = songs.pop(index)
            target = len(songs) if before is None else next((place for place, other in enumerate(songs) if other["id"] == before), None)
            if target is None:
                raise PanelError("playlist_changed")
            songs.insert(target, song)
            self._changed(playlist, data, "moved", 1, song["info"].get("title") or "")

        await self._change(guild.id, name, move)
        return {"undo": await self._remember(guild.id, op="move", name=name, id=song_id, before=old["before"])}

    async def _rename(self, guild: discord.Guild, name: str, data: Dict[str, Any]) -> Dict[str, Any]:
        """Give a playlist another name. The schedule follows."""
        title = self.panel._name({"name": data.get("title")})
        old_key, new_key = PlaylistService._key(guild.id, name), PlaylistService._key(guild.id, title)
        old_title = name
        async with self._redis.pipeline(transaction=True) as pipe:
            for _attempt in range(20):
                await pipe.watch(old_key, new_key)
                raw = await pipe.get(old_key)
                if not raw:
                    raise PanelError("playlist_missing", 404)
                if new_key != old_key and await pipe.exists(new_key):
                    raise PanelError("playlist_exists")
                playlist = _read(raw)
                old_title = playlist["meta"].get("title") or name
                link = playlist["meta"].get("sync")
                self._changed(playlist, data, "renamed", 0, old_title)
                playlist["meta"].update({"title": title, **({"sync": link} if link else {})})
                pipe.multi()
                pipe.delete(old_key)
                pipe.set(new_key, json.dumps(playlist))
                try:
                    await pipe.execute()
                    break
                except WatchError:
                    continue
            else:
                raise PanelError("playlist_busy")
        await self.panel.schedule.playlist_renamed(guild.id, name, title.lower())
        await self.panel.rules.playlist_renamed(guild.id, name, title.lower())
        return {"name": title.lower(), "undo": await self._remember(guild.id, op="rename", name=title.lower(), title=old_title)}

    async def _take(self, key: str) -> Optional[str]:
        """Read and delete in one step. Two people deleting at once do not both get the playlist."""
        pipe = self._redis.pipeline(transaction=True)
        pipe.get(key)
        pipe.delete(key)
        return (await pipe.execute())[0]

    async def delete(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        name = self.panel._name(data).lower()
        raw = await self._take(PlaylistService._key(guild.id, name))
        if not raw:
            raise PanelError("playlist_missing", 404)
        return {"undo": await self._remember(guild.id, op="restore", name=name, raw=raw)}

    async def undo(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Take one change back. What others have done since stays."""
        raw = await self._take(f"panel:playlist-undo:{guild.id}:{str(data.get('undo') or '')[:32]}")
        if not raw:
            raise PanelError("undo_gone")
        step = json.loads(raw)
        by = {"actorId": data.get("actorId")}
        if step["op"] == "restore":
            if not await self._redis.set(PlaylistService._key(guild.id, step["name"]), step["raw"], nx=True):
                raise PanelError("playlist_exists")
        elif step["op"] == "insert":
            def insert(playlist: Dict[str, Any]) -> None:
                for entry in step["songs"]:
                    places = {song["id"]: place for place, song in enumerate(playlist["tracks"])}
                    playlist["tracks"].insert(places.get(entry["before"], len(places)), entry["song"])
                self._changed(playlist, by, "restored", len(step["songs"]))

            await self._change(guild.id, step["name"], insert)
        else:
            await self.edit(guild, {**step, **by})
        return {"name": (step.get("title") or step["name"]).lower()}

    # ------------------------------------------------------------------ from a link
    async def _known_sources(self) -> Optional[Set[str]]:
        """Return the sources Lavalink has, or None if it cannot be asked."""
        until, known = self._sources
        if known is not None and until > time.monotonic():
            return known
        found: Set[str] = set()
        for node in self.bot.lavalink.node_manager.available_nodes:
            try:
                info = await asyncio.wait_for(node.get_info(), 3)
                found.update(str(name).lower() for name in info.get("sourceManagers", []))
            except Exception as exc:
                self.logger.debug("Lavalink did not name its sources: %r", exc)
        if not found:
            return None
        self._sources = (time.monotonic() + SOURCES_SECONDS, found)
        return found

    async def sources(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        """Name the services a link may come from: working ones, those outside the plan and those the bot cannot read."""
        known = await self._known_sources()
        _level, allowed = await self.bot.server_settings.source_policy(guild.id)
        answer: Dict[str, Any] = {"works": [], "plan": [], "missing": [], "sure": known is not None}
        for name, _hosts, source in SERVICES:
            if (known is not None and source not in known) or (source == "youtube" and not youtube_enabled()):
                answer["missing"].append(name)
            else:
                answer["works" if allowed is None or source in allowed else "plan"].append(name)
        return answer

    async def _load(self, guild: discord.Guild, query: str, data: Dict[str, Any], *, whole: bool = False) -> Tuple[List[Dict[str, Any]], str, int]:
        """Return the songs behind a search or link, the name of the list and how many songs the plan leaves out."""
        is_link = query.startswith(("http://", "https://"))
        if is_link:
            service = service_of(query)
            if service is None:
                raise PanelError("link_unknown", 400)
            if refused(query):
                raise PanelError("youtube_off")
            known = await self._known_sources()
            if known is not None and service[1] not in known:
                raise PanelError("source_missing")
        try:
            result = await asyncio.wait_for(self.bot.lavalink.get_tracks(query if is_link else f"ytsearch:{query}"), LOOKUP_SECONDS)
        except asyncio.TimeoutError as exc:
            raise PanelError("link_slow", 504) from exc
        kind = load_kind(result)
        if kind == "error":
            raise PanelError("link_closed" if is_link else "nothing_found", 404)
        tracks = list(result.tracks)
        if not tracks:
            raise PanelError("link_closed" if is_link else "nothing_found", 404)
        if whole and kind != "playlist":
            raise PanelError("link_is_song", 400)
        if kind != "playlist":
            tracks = tracks[:1]
        fitting, _allowed, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, tracks)
        if not fitting:
            raise PanelError("source_not_in_plan")
        requester = self.panel._user_id(data.get("actorId"))
        for track in fitting:
            track.requester = requester
        name = getattr(getattr(result, "playlist_info", None), "name", None) or ""
        return PlaylistService._serialise(fitting), str(name), len(tracks) - len(fitting)

    async def take_over(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Copy a playlist from a music service or another server. With ``look`` it is only shown."""
        source = str(data.get("source") or "").strip()[:500]
        code = self._code(source)
        shared_by = None
        if code:
            raw = await self._redis.get(f"playlist-share:{code}")
            if not raw:
                raise PanelError("code_unknown", 404)
            shared = json.loads(raw)
            songs, title, left_out, shared_by = shared["tracks"], shared["title"], 0, shared.get("server")
        elif source.startswith(("http://", "https://")):
            self.panel._check_pace(data.get("actorId"))
            songs, title, left_out = await self._load(guild, source, data, whole=True)
        else:
            raise PanelError("link_unknown", 400)
        title = re.sub(r"\s*:\s*", " ", str(data.get("name") or title)).strip()[:50] or "Playlist"
        answer = {"title": title, "count": len(songs), "duration": _length(songs), "leftOut": left_out, "server": shared_by}
        if data.get("look"):
            shown = [_shown({**song, "id": str(place), "requester": None}) for place, song in enumerate(songs[:5])]
            return {**answer, "songs": shown}
        requester = self.panel._user_id(data.get("actorId"))
        name = await self._create(guild.id, title, [{**song, "requester": requester} for song in songs], data, "imported", free_name=True)
        return {**answer, "name": name, "count": min(len(songs), MAX_SONGS)}

    # ------------------------------------------------------------------ share
    @staticmethod
    def _code(text: str) -> Optional[str]:
        """Find a share code in what was pasted: the bare code, written with or without a dash, or our link."""
        link = re.search(r"/playlist/([\w-]+)/?(?:[?#].*)?$", text)
        # Spotify and others have /playlist/ in their links as well.
        if link and service_of(text):
            return None
        code = re.sub(r"[\s-]", "", link.group(1) if link else text).upper()
        return code if re.fullmatch(f"[{CODE_LETTERS}]{{{CODE_LENGTH}}}", code) else None

    async def share(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store a copy without names under a code. Whoever has the code can take it over for 30 days."""
        name = self.panel._name(data).lower()
        raw = await self._redis.get(PlaylistService._key(guild.id, name))
        if not raw:
            raise PanelError("playlist_missing", 404)
        playlist = _read(raw)
        if not playlist["tracks"]:
            raise PanelError("playlist_empty")
        code = "".join(secrets.choice(CODE_LETTERS) for _ in range(CODE_LENGTH))
        copy = {
            "title": playlist["meta"].get("title") or name,
            "server": str(guild.name),
            "tracks": [{"encoded": song.get("encoded") or song.get("track"), "info": song["info"]} for song in playlist["tracks"]],
        }
        await self._redis.set(f"playlist-share:{code}", json.dumps(copy), ex=SHARE_SECONDS)
        return {"code": f"{code[:5]}-{code[5:]}", "days": SHARE_SECONDS // 86400}

    # ------------------------------------------------------------------ from an evening
    async def from_evening(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Make a playlist of the songs that ran between two times, each one once and in their order."""
        title = self.panel._name(data)
        begin, end = (datetime.fromisoformat(str(data.get(edge)).replace("Z", "+00:00")) for edge in ("from", "to"))
        entries: Dict[str, Dict[str, Any]] = {}
        for entry in reversed(await self.panel.stored_history(guild.id)):
            if begin <= datetime.fromisoformat(entry["playedAt"]) <= end:
                entries.setdefault(entry.get("uri") or f"{entry['title']} {entry['author']}", entry)
        if not entries:
            raise PanelError("evening_gone", 404)
        requester = self.panel._user_id(data.get("actorId"))
        slots = asyncio.Semaphore(LOOKUPS_AT_ONCE)

        async def song(entry: Dict[str, Any]) -> Optional[Dict[str, Any]]:
            if entry.get("encoded"):
                info = {
                    "identifier": entry.get("identifier") or "", "isSeekable": True, "isStream": False, "author": entry["author"], "length": entry["duration"],
                    "title": entry["title"], "uri": entry.get("uri"), "sourceName": entry.get("source"), "artworkUrl": entry.get("artworkUrl"),
                }
                return {"encoded": entry["encoded"], "info": info, "requester": requester}
            # Songs from before this function existed have to be looked up again.
            async with slots:
                query = (None if refused(entry.get("uri") or "") else entry.get("uri")) or f"ytsearch:{entry['title']} {entry['author']}"
                try:
                    tracks = list((await self.bot.lavalink.get_tracks(query)).tracks)[:1]
                except Exception as exc:
                    self.logger.debug("Song of an evening not found again: %r", exc)
                    return None
                for track in tracks:
                    track.requester = requester
                return PlaylistService._serialise(tracks)[0] if tracks else None

        work = [asyncio.ensure_future(song(entry)) for entry in list(entries.values())[:EVENING_SONGS]]
        done, late = await asyncio.wait(work, timeout=LOOKUP_SECONDS)
        for task in late:
            task.cancel()
        songs = [task.result() for task in work if task in done]
        found = [entry for entry in songs if entry]
        if not found:
            raise PanelError("nothing_found", 404)
        name = await self._create(guild.id, title, found, data, "evening")
        return {"name": name, "title": title, "count": len(found), "missing": len(entries) - len(found)}
