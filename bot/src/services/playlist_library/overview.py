"""Lists and shows playlists."""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

import discord

from src.services.panel_errors import PanelError
from src.services.playlist_library.common import SONGS_IN_LIST
from src.services.playlist_library.songs import _length, _read, _shown
from src.services.playlist_service import PlaylistService
from src.utils.part import Part


class PlaylistOverview(Part):
    """Lists and shows playlists."""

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
