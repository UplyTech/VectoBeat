"""Loads a synced playlist anew when it is opened."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Dict, List, Optional

import discord
import lavalink

from src.services.playlists.errors import PlaylistStorageError
from src.utils.part import Part
from src.utils.tracks import load_kind


class PlaylistRefresh(Part):
    """Loads a synced playlist anew when it is opened."""

    async def _refresh_synced_playlist(
        self,
        guild: discord.Guild,
        playlist_name: str,
        metadata: Dict[str, Any],
        requester_id: Optional[int],
    ) -> Optional[tuple[List[lavalink.AudioTrack], Dict[str, Any]]]:
        sync_info = metadata.get("sync")
        if not isinstance(sync_info, dict):
            return None
        source = sync_info.get("source")
        if not isinstance(source, str) or not source:
            return None
        try:
            result = await self.bot.lavalink.get_tracks(source)
        except Exception as exc:  # pragma: no cover - network safeguard
            if self.bot.logger:
                self.bot.logger.warning(
                    "Failed to refresh a synced playlist for guild %s: %s",
                    guild.id,
                    exc,
                )
            return None
        if not result or not result.tracks:
            return None
        refreshed = list(result.tracks)
        if requester_id:
            for track in refreshed:
                track.requester = requester_id
        updated_meta = {
            **metadata,
            "sync": {
                **sync_info,
                "loadType": load_kind(result),
                "lastSyncedAt": datetime.utcnow().isoformat(),
                "trackCount": len(refreshed),
            },
        }
        service = self._playlist_service()
        try:
            await service.save_playlist(guild.id, playlist_name, refreshed, metadata=updated_meta)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed to persist a refreshed playlist for guild %s: %s",
                    guild.id,
                    exc,
                )
        return refreshed, updated_meta
