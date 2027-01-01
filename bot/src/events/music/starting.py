"""A song begins."""

from __future__ import annotations

import logging
import asyncio

import discord
import lavalink
from lavalink.events import TrackStartEvent

from src.services.autoplay_service import AutoplayError
from src.services.bot_options import option
from src.services.lavalink.player import VectoPlayer
from src.utils.cards import plain
from src.utils.i18n import t
from src.utils.part import Part
from src.utils.tracks import continues

logger = logging.getLogger(__name__)


class TrackStart(Part):
    """A song begins."""

    @lavalink.listener(TrackStartEvent)
    async def on_track_start(self, event: TrackStartEvent) -> None:
        """Announce when a new track begins, unless suppressed by manual play."""
        if not getattr(event, "player", None):
            return

        player: VectoPlayer = event.player  # type: ignore[assignment]
        # A song on repeat is the same object again, but needs new votes.
        player.store("skip_votes", None)
        if player.fetch("quiz"):  # nobody may see the answer
            return
        if player.fetch("suppress_next_announcement", False):
            player.store("suppress_next_announcement", False)
            return

        settings_state = await self._get_server_settings_state(player)
        await self._apply_playback_quality(player, settings_state, fetch_if_missing=False)
        await self._apply_adaptive_mastering(player)
        crossfade_enabled = self._crossfade_enabled(settings_state)
        previous_crossfade = bool(player.fetch("auto_crossfade_active"))
        player.store("auto_crossfade_active", crossfade_enabled)

        channel = self._channel(player)
        if not channel:
            return

        lang, _factory = self._language_and_factory(channel)
        track = event.track
        profile_manager = getattr(self.bot, "profile_manager", None)
        announcement_style = player.fetch("announcement_style")
        if announcement_style is None and profile_manager:
            announcement_style = profile_manager.get(player.guild_id).announcement_style
            player.store("announcement_style", announcement_style)
        announcement_style = announcement_style or "rich"

        self._fade_in(player, track, crossfade_enabled, previous_crossfade)

        autoplay_service = getattr(self.bot, "autoplay_service", None)
        payload = {
            "title": track.title,
            "author": track.author,
            "identifier": getattr(track, "identifier", ""),
        }
        player.store("last_track_metadata", payload)

        if self._queue_copilot:
            try:
                asyncio.create_task(self._queue_copilot.on_track_start(player, track))
            except Exception as exc:  # pragma: no cover - defensive
                logger.debug("Queue copilot track_start failed: %s", exc)

        await self._load_lyrics(player, track)

        if autoplay_service and not continues(track):
            try:
                await autoplay_service.record_play(player.guild_id, track)
            except AutoplayError as exc:
                logger.error("Failed recording autoplay history: %s", exc)

        status_api = getattr(self.bot, "status_api", None)
        if status_api:
            status_api.record_stream_event(
                guild_id=player.guild_id,
                track={
                    "title": track.title,
                    "author": track.author,
                    "identifier": getattr(track, "identifier", None),
                    "uri": getattr(track, "uri", None),
                    "duration": getattr(track, "duration", None),
                },
            )

        answered = player.fetch("skip_announcement")
        player.store("skip_announcement", None)
        # The player message comes from session_service.py. This is the short form some servers have chosen.
        if announcement_style == "minimal" and not answered and not continues(track) and not self._is_music_channel(channel):
            if await option(self.bot, player.guild_id, "playerMessage") != "on_request":
                message = f"🎶 **{t('Now playing', lang)}:** {track.title} — `{track.author}`"
                try:
                    await channel.send(view=plain(message), silent=True, allowed_mentions=discord.AllowedMentions.none())
                except Exception as exc:
                    logger.error("Failed to send minimal now playing message: %s", exc)

        await self._report_start(player, track)
