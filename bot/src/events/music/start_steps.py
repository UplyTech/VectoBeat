"""The single steps when a song begins."""

from __future__ import annotations

import asyncio
import logging

import lavalink

from src.services import seats
from src.utils.part import Part

logger = logging.getLogger(__name__)


class StartSteps(Part):
    """The single steps when a song begins."""

    def _fade_in(
        self, player: lavalink.DefaultPlayer, track: lavalink.AudioTrack, crossfade_enabled: bool, previous_crossfade: bool
    ) -> None:
        if crossfade_enabled:
            self._cancel_fade_task(player.guild_id)
            restore_volume = player.fetch("crossfade_restore_volume") or player.volume
            current_volume = player.volume
            if current_volume < restore_volume:
                ramp_task = self._ramp_volume(player, current_volume, restore_volume)
                asyncio.create_task(ramp_task)
            fade_task = self._schedule_fade_out(player, track)
            self._fade_tasks[seats.place(player.guild_id)] = asyncio.create_task(fade_task)
        else:
            if previous_crossfade:
                self._cancel_fade_task(player.guild_id)
            player.store("crossfade_restore_volume", None)

    async def _load_lyrics(self, player: lavalink.DefaultPlayer, track: lavalink.AudioTrack) -> None:
        lyrics_payload = None
        lyrics_service = getattr(self.bot, "lyrics_service", None)
        if lyrics_service:
            try:
                lyrics_payload = await lyrics_service.fetch(
                    title=track.title,
                    artist=track.author,
                    duration_ms=getattr(track, "duration", None),
                )
            except Exception as exc:  # pragma: no cover - defensive
                logger.debug("Lyrics lookup failed for '%s': %s", track.title, exc)
                lyrics_payload = None
        player.store("lyrics_payload", lyrics_payload)

    async def _report_start(self, player: lavalink.DefaultPlayer, track: lavalink.AudioTrack) -> None:
        """Tell the control panel, the activity log and the statistics."""
        await self._emit_queue_event(
            player,
            "play",
            {
                "track": {
                    "title": track.title,
                    "author": track.author,
                    "identifier": getattr(track, "identifier", None),
                    "uri": getattr(track, "uri", None),
                    "duration": getattr(track, "duration", None),
                },
                "requester": getattr(track, "requester", None),
            },
        )
        await self._publish_queue_state(player, "track_start")
        await self._record_compliance(
            player,
            "track_start",
            {
                "title": track.title,
                "author": track.author,
                "identifier": getattr(track, "identifier", None),
            },
        )
        await self._record_analytics(
            player,
            "track_start",
            {"title": track.title, "duration": getattr(track, "duration", 0)},
        )
