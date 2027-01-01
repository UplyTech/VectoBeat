"""Playlists in the Control Panel: edit together, take over from a link, share with other servers.

Several people may edit the same playlist at once. The page therefore never sends a whole list back.
It sends one change that names its songs by ID, and the change is applied to the latest version in a
transaction. Nothing that somebody else has done in the meantime gets lost.
"""

from __future__ import annotations

import json
import logging
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, Set, Tuple

import discord
from redis import WatchError

from src.services.panel_errors import PanelError
from src.services.playlist_library.changing import Changing
from src.services.playlist_library.common import MAX_SONGS
from src.services.playlist_library.overview import PlaylistOverview
from src.services.playlist_library.sharing import Sharing
from src.services.playlist_library.songs import _new_id, _read
from src.services.playlist_library.sources import PlaylistSources
from src.services.playlist_library.undoing import Undoing
from src.services.playlists.errors import PLAYLIST_STORAGE_LIMITS
from src.services.playlist_service import PlaylistService
from src.utils.tracks import visible_song


class PlaylistLibrary(Changing, Undoing, PlaylistSources, Sharing, PlaylistOverview):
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
