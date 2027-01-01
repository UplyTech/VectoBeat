"""Changes songs of a playlist."""

from __future__ import annotations

import json
from typing import Any, Dict, List, Optional

import discord
from redis import WatchError

from src.services.panel_errors import PanelError
from src.services.playlist_library.common import MAX_SONGS
from src.services.playlist_library.songs import _new_id, _read
from src.services.playlist_service import PlaylistService
from src.utils.part import Part


class Changing(Part):
    """Changes songs of a playlist."""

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
