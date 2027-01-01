"""A first playlist for new servers."""

from __future__ import annotations

import asyncio
from typing import Any, Dict, List

import discord

from src.services.panel.common import (
    STARTER_MARK, STARTER_SEARCHES, STARTER_SECONDS, STARTER_SONGS_PER_SEARCH, STARTER_SONG_MS,
)
from src.services.playlists.errors import PlaylistStorageError
from src.utils.part import Part


class StarterPlaylist(Part):
    """A first playlist for new servers."""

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
