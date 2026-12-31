"""Favourite songs of a person. They belong to the person, not to a server, and only the bot reads them.

Stored in Redis as ``favorites:<user id>``, without an end. ``/favorites clear`` and
``/privacy stats delete`` remove everything.
"""

from __future__ import annotations

import hashlib
import json
import time
from typing import Any, Dict, List, Optional

from src.utils.tracks import source_name, track_from_payload, track_payload

LIMIT = 500


def favorites_key(user_id: int) -> str:
    return f"favorites:{int(user_id)}"


def song_id(track: Any) -> str:
    """Return a short name for a song that stays the same on every server."""
    return hashlib.sha256(f"{source_name(track)}:{track.identifier}".encode()).hexdigest()[:16]


class Favorites:
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    async def toggle(self, user_id: int, track: Any) -> str:
        """Add the song or take it out. Returns ``added``, ``removed`` or ``full``."""
        key, field = favorites_key(user_id), song_id(track)
        if await self._redis.hexists(key, field):
            await self._redis.hdel(key, field)
            return "removed"
        if await self.count(user_id) >= LIMIT:
            return "full"
        await self._redis.hset(key, field, json.dumps({**track_payload(track), "at": time.time()}))
        return "added"

    async def all(self, user_id: int) -> List[Dict[str, Any]]:
        """Return the songs with their ``id``, newest first."""
        stored = await self._redis.hgetall(favorites_key(user_id))
        entries = [{**json.loads(value), "id": field} for field, value in stored.items()]
        return sorted(entries, key=lambda entry: -entry.get("at", 0))

    async def tracks(self, user_id: int, only: Optional[str] = None) -> List[Any]:
        """Return the songs ready to play, newest first, or just the one with this ID or title."""
        entries = [entry for entry in await self.all(user_id) if not only or only in (entry["id"], entry["info"]["title"])]
        found = (track_from_payload(entry, user_id) for entry in entries)
        return [track for track in found if track]

    async def count(self, user_id: int) -> int:
        return int(await self._redis.hlen(favorites_key(user_id)))

    async def remove(self, user_id: int, field: str) -> None:
        await self._redis.hdel(favorites_key(user_id), field)

    async def clear(self, user_id: int) -> None:
        await self._redis.delete(favorites_key(user_id))
