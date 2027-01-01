"""Redis-backed playlist persistence."""

from __future__ import annotations

import json
import logging
from typing import Any, Dict, Iterable, List, Optional

import lavalink
from redis import RedisError

from src.configs.sections.storage import RedisConfig
from src.services.playlists.errors import PlaylistStorageError
from src.services.playlists.loading import PlaylistLoading
from src.services.store.client import connect


class PlaylistService(PlaylistLoading):
    """Provide CRUD operations for guild playlists using Redis storage."""

    def __init__(self, config: RedisConfig, *, logger: Optional[logging.Logger] = None) -> None:
        self.config = config
        self.logger = logger
        self._redis = connect(config)

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _key(guild_id: int, name: str) -> str:
        return f"playlist:{guild_id}:{name.lower()}"

    # ------------------------------------------------------------------ CRUD operations
    async def save_playlist(
        self,
        guild_id: int,
        name: str,
        tracks: Iterable[lavalink.AudioTrack],
        *,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> int:
        """Persist the provided tracks under ``name`` and return the count saved."""
        serialised = self._serialise(tracks)
        key = self._key(guild_id, name)
        payload: Dict[str, Any] = {"tracks": serialised}
        if metadata:
            payload["meta"] = metadata
        try:
            await self._redis.set(key, json.dumps(payload))
            return len(serialised)
        except RedisError as exc:  # pragma: no cover - network call
            if self.logger:
                self.logger.error("Failed saving a playlist for %s: %s", guild_id, exc)
            raise PlaylistStorageError(str(exc)) from exc

    async def list_playlists(self, guild_id: int) -> List[str]:
        """Return a sorted list of playlist names stored for the guild."""
        pattern = self._key(guild_id, "*")
        names = set()
        try:
            async for key in self._redis.scan_iter(pattern):
                _, _, remainder = key.partition(":")
                _, _, name = remainder.partition(":")
                if name:
                    names.add(name)
        except RedisError as exc:  # pragma: no cover - network call
            if self.logger:
                self.logger.error("Failed listing playlists for %s: %s", guild_id, exc)
            raise PlaylistStorageError(str(exc)) from exc
        return sorted(names)

    async def delete_playlist(self, guild_id: int, name: str) -> bool:
        """Delete the named playlist; returns True if a key was removed."""
        key = self._key(guild_id, name)
        try:
            removed = await self._redis.delete(key)
            return bool(removed)
        except RedisError as exc:  # pragma: no cover - network call
            if self.logger:
                self.logger.error("Failed deleting playlist '%s' for %s: %s", name, guild_id, exc)
            raise PlaylistStorageError(str(exc)) from exc

    async def ping(self) -> bool:
        """Check connectivity with the backing Redis instance."""
        try:
            await self._redis.ping()  # type: ignore[misc]
            if self.logger:
                self.logger.info(
                    "Playlist storage reachable at %s:%s db=%s",
                    self.config.host,
                    self.config.port,
                    self.config.db,
                )
            return True
        except RedisError as exc:  # pragma: no cover - network call
            if self.logger:
                self.logger.error("Playlist storage ping failed: %s", exc)
            raise PlaylistStorageError(str(exc)) from exc

    async def close(self) -> None:
        """Close the Redis connection."""
        try:
            await self._redis.close()
            await self._redis.connection_pool.disconnect()
        except RedisError:
            pass
