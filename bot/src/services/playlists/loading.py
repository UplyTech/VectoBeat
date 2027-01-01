"""Turns saved songs into songs that can be played."""

from __future__ import annotations

import json
from typing import Any, Dict, Iterable, List, Optional, Tuple

import lavalink
from redis import RedisError

from src.services.playlists.errors import PlaylistStorageError
from src.utils.part import Part
from src.utils.tracks import track_from_payload, track_payload


class PlaylistLoading(Part):
    """Turns saved songs into songs that can be played."""

    @staticmethod
    def _serialise(tracks: Iterable[lavalink.AudioTrack]) -> List[Dict[str, Any]]:
        return [{**track_payload(track), "requester": getattr(track, "requester", None)} for track in tracks]

    @staticmethod
    def _deserialise(
        entries: List[Dict[str, Any]], *, default_requester: Optional[int] = None
    ) -> List[lavalink.AudioTrack]:
        tracks: List[lavalink.AudioTrack] = []
        for entry in entries:
            track = track_from_payload(entry, entry.get("requester", default_requester))
            if track:
                tracks.append(track)
        return tracks

    async def load_playlist(
        self,
        guild_id: int,
        name: str,
        *,
        default_requester: Optional[int] = None,
    ) -> Tuple[List[lavalink.AudioTrack], Optional[Dict[str, Any]]]:
        """Fetch and deserialise a playlist by name, returning tracks and metadata."""
        key = self._key(guild_id, name)
        try:
            data = await self._redis.get(key)
        except RedisError as exc:  # pragma: no cover - network call
            if self.logger:
                self.logger.error("Failed loading a playlist for %s: %s", guild_id, exc)
            raise PlaylistStorageError(str(exc)) from exc
        if not data:
            return [], None
        try:
            items = json.loads(data)
        except json.JSONDecodeError:
            if self.logger:
                self.logger.error("Invalid playlist payload for key %s", key)
            return [], None

        metadata: Optional[Dict[str, Any]] = None
        track_entries: List[Dict[str, Any]] = []
        if isinstance(items, dict):
            meta = items.get("meta")
            metadata = meta if isinstance(meta, dict) else None
            track_entries = items.get("tracks", []) if isinstance(items.get("tracks"), list) else []
        elif isinstance(items, list):
            track_entries = items
        else:
            track_entries = []

        tracks = self._deserialise(track_entries, default_requester=default_requester)
        return tracks, metadata
