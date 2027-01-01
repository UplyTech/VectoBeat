"""Finds a song for autoplay and checks it against the rules of the server."""

from __future__ import annotations

import logging
from typing import Any, Optional

import lavalink

from src.configs.settings import CONFIG
from src.services.autoplay_service import AutoplayError
from src.utils.part import Part
from src.utils.tracks import source_name

logger = logging.getLogger(__name__)


class AutoplaySong(Part):
    """Finds a song for autoplay and checks it against the rules of the server."""

    async def _find_autoplay_song(self, player: lavalink.DefaultPlayer) -> Optional[lavalink.AudioTrack]:
        metadata = player.fetch("last_track_metadata") or {}
        artist = metadata.get("author")
        autoplay_service = getattr(self.bot, "autoplay_service", None)
        recommendation: Optional[lavalink.AudioTrack] = None

        if autoplay_service:
            try:
                recommendation = await autoplay_service.recommend(
                    guild_id=player.guild_id,
                    limit=CONFIG.autoplay.discovery_limit,
                    exclude_identifier=metadata.get("identifier"),
                    artist=artist,
                    requester=getattr(self.bot.user, "id", 0),
                    random_pick=CONFIG.autoplay.random_pick,
                )
            except AutoplayError as exc:
                logger.error("Autoplay recommendation failed: %s", exc)

        if not recommendation:
            query_terms = f"{artist or ''} {metadata.get('title', '')}".strip()
            if query_terms:
                try:
                    search_query = f"ytsearch{CONFIG.autoplay.discovery_limit}:{query_terms}"
                    results = await self.bot.lavalink.get_tracks(search_query)
                except Exception as exc:  # pragma: no cover - network safeguard
                    logger.error("Autoplay search failed: %s", exc)
                else:
                    tracks = results.tracks if results else []
                    if tracks:
                        meta_identifier = metadata.get("identifier")
                        recommendation = next(
                            (entry for entry in tracks if getattr(entry, "identifier", None) != meta_identifier),
                            tracks[0],
                        )
                        recommendation.requester = getattr(self.bot.user, "id", 0)
        return recommendation

    async def _allowed_autoplay_song(
        self, player: lavalink.DefaultPlayer, song: lavalink.AudioTrack, settings_service: Any
    ) -> Optional[lavalink.AudioTrack]:
        """The song, if there is room for it and the server allows its source."""
        capacity = await settings_service.check_queue_capacity(
            player.guild_id,
            existing_tracks=len(player.queue),
            tracks_to_add=1,
        )
        if not capacity.allowed:
            logger.info(
                "Skipping autoplay recommendation for guild %s due to queue capacity (limit=%s).",
                player.guild_id,
                capacity.limit,
            )
            await self._notify_capacity_block(player, capacity)
            return None
        filtered_tracks, allowed_sources, level = await settings_service.filter_tracks_for_guild(
            player.guild_id,
            [song],
        )
        if not filtered_tracks:
            source = source_name(song)
            logger.info(
                "Skipping autoplay recommendation for guild %s due to source policy (source=%s, plan=%s).",
                player.guild_id,
                source,
                level,
            )
            return None
        return filtered_tracks[0]
