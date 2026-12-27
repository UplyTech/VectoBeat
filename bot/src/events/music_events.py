"""Music related event listeners used to broadcast playback updates."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict, Optional, Tuple, TYPE_CHECKING

import discord
import lavalink
from discord.ext import commands
from lavalink.events import QueueEndEvent, TrackEndEvent, TrackStartEvent, TrackStuckEvent, TrackExceptionEvent

from src.configs.settings import CONFIG
from src.services.autoplay_service import AutoplayError
from src.services.bot_options import option
from src.services.lavalink_service import VectoPlayer
from src.services.server_settings_service import GuildSettingsState
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.replies import ERROR_SECONDS
from src.utils.tone import say
from src.utils.tracks import source_name

if TYPE_CHECKING:
    from src.services.queue_telemetry_service import QueueTelemetryService
    from src.services.queue_sync_service import QueueSyncService
    from src.services.alert_service import AlertService
    from src.services.analytics_export_service import AnalyticsExportService

logger = logging.getLogger(__name__)
LAST_SONG_SECONDS = 60.0


class MusicEvents(commands.Cog):
    """React to Lavalink events and emit informative embeds."""

    def __init__(self, bot: commands.Bot) -> None:
        from typing import cast, Any
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)
        self._fade_tasks: Dict[int, asyncio.Task] = {}
        if getattr(self.bot, "lavalink", None):
            self.bot.lavalink.add_event_hooks(self)
        self._queue_copilot = getattr(bot, "queue_copilot", None)

    def _telemetry(self) -> Optional[QueueTelemetryService]:
        return getattr(self.bot, "queue_telemetry", None)

    def _queue_sync_service(self) -> Optional[QueueSyncService]:
        return getattr(self.bot, "queue_sync", None)

    def _alert_service(self) -> Optional[AlertService]:
        return getattr(self.bot, "alerts", None)

    def _analytics_export_service(self) -> Optional[AnalyticsExportService]:
        return getattr(self.bot, "analytics_export", None)

    async def _publish_queue_state(
        self,
        player: Optional[VectoPlayer],
        reason: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        service = self._queue_sync_service()
        if service and player:
            await service.publish_state(player.guild_id, player, reason, metadata=metadata)

    async def _record_compliance(self, player: Optional[VectoPlayer], event: str, details: Dict[str, Any]) -> None:
        service = self._alert_service()
        if service and player:
            await service.record_compliance(player.guild_id, event, details)

    async def _moderator_alert(self, guild_id: int, message: str, **extras: Any) -> None:
        service = self._alert_service()
        if service:
            await service.moderator_alert(guild_id, message, **extras)

    async def _incident_alert(self, guild_id: int, message: str, *, priority: bool = False, **extras: Any) -> None:
        service = self._alert_service()
        if service:
            await service.incident_alert(guild_id, message, priority=priority, **extras)

    async def _notify_capacity_block(self, player: Optional[VectoPlayer], capacity: Any) -> None:
        if not player:
            return
        await self._moderator_alert(
            player.guild_id,
            "Autoplay paused because the queue reached its plan limit.",
            limit=getattr(capacity, "limit", None),
            remaining=getattr(capacity, "remaining", None),
            tier=getattr(capacity, "plan_label", lambda: "Unknown")(),
        )

    async def _record_analytics(self, player: Optional[VectoPlayer], event: str, payload: Dict[str, Any]) -> None:
        service = self._analytics_export_service()
        if service and player:
            await service.record_event(player.guild_id, event, payload)

    async def _emit_queue_event(self, player: VectoPlayer, event: str, payload: dict) -> None:
        service = self._telemetry()
        if not service:
            return
        payload = {**payload, **self._queue_metrics(player)}
        guild = self.bot.get_guild(player.guild_id)
        shard_id = guild.shard_id if guild else None
        await service.emit(event=event, guild_id=player.guild_id, shard_id=shard_id, payload=payload)

    @staticmethod
    def _queue_metrics(player: VectoPlayer) -> Dict[str, int]:
        queue = list(getattr(player, "queue", []))
        queue_length = len(queue)
        queue_duration = 0
        for track in queue:
            duration = getattr(track, "duration", 0) or 0
            queue_duration += max(0, int(duration))
        return {"queue_length": queue_length, "queue_duration_ms": queue_duration}

    def _channel(self, player: VectoPlayer) -> Optional[discord.abc.Messageable]:
        """Find the message channel associated with a Lavalink player."""
        session = getattr(self.bot, "session", None)
        if session and (channel := session.messages.channel_for(player)):
            return channel
        channel_id = getattr(player, "text_channel_id", None)
        if not channel_id:
            return None
        guild = self.bot.get_guild(player.guild_id)
        if not guild:
            return None
        channel = guild.get_channel(channel_id)
        if isinstance(channel, discord.abc.Messageable):
            return channel
        return None

    def _is_music_channel(self, channel: Any) -> bool:
        """The music channel stays tidy, the player message there says enough."""
        session = getattr(self.bot, "session", None)
        return bool(session and session.messages.is_music_channel(channel.guild, channel))

    async def _one_message(self, player: VectoPlayer) -> bool:
        """Return whether the server wants one player message and nothing else."""
        return bool(getattr(self.bot, "session", None)) and await option(self.bot, player.guild_id, "playerMessage") == "one"

    def _language_and_factory(self, channel: discord.abc.Messageable) -> Tuple[str, EmbedFactory]:
        """Return the language and the embed factory for messages in this channel."""
        guild = channel.guild if isinstance(channel, discord.abc.GuildChannel) else None
        lang = guild_language(self.bot, guild)
        return lang, EmbedFactory(guild.id if guild else None, lang)

    # ------------------------------------------------------------------ Crossfade helpers
    def _cancel_fade_task(self, guild_id: int) -> None:
        task = self._fade_tasks.pop(guild_id, None)
        if task and not task.done():
            task.cancel()

    async def _get_server_settings_state(self, player: VectoPlayer) -> Optional[GuildSettingsState]:
        """Fetch the cached server settings for ``player.guild_id``."""
        service = getattr(self.bot, "server_settings", None)
        if not service:
            return None
        try:
            return await service.get_settings(player.guild_id)
        except Exception as exc:  # pragma: no cover - defensive around network/cache errors
            logger.debug("Server settings fetch failed for guild %s: %s", player.guild_id, exc)
            return None

    async def _apply_playback_quality(
        self,
        player: VectoPlayer,
        state: Optional[GuildSettingsState] = None,
        *,
        fetch_if_missing: bool = True,
    ) -> None:
        """Apply playback-quality filters based on the guild's server settings."""
        if state is None and fetch_if_missing:
            state = await self._get_server_settings_state(player)

        quality_source = state.settings if state else {}
        quality = str(quality_source.get("playbackQuality") or "standard").lower()
        cached = player.fetch("playback_quality_mode")
        if cached == quality:
            return

        player.store("playback_quality_mode", quality)
        try:
            if quality == "hires":
                await player.remove_filter(lavalink.LowPass)
                logger.debug("Applied hi-res playback profile for guild %s", player.guild_id)
            else:
                await player.set_filter(lavalink.LowPass(smoothing=20.0))
                logger.debug("Applied standard playback profile for guild %s", player.guild_id)
        except Exception as exc:
            logger.warning("Failed to set playback quality '%s' for guild %s: %s", quality, player.guild_id, exc)

    def _crossfade_enabled(self, state: Optional[GuildSettingsState]) -> bool:
        """Return whether crossfade should be active for the given state."""
        if state and "autoCrossfade" in state.settings:
            return bool(state.settings.get("autoCrossfade"))
        return CONFIG.crossfade.enabled and CONFIG.crossfade.duration_ms > 0

    async def _ramp_volume(self, player: VectoPlayer, start: int, end: int) -> None:
        """Adjust volume gradually from ``start`` to ``end``."""
        steps = max(1, CONFIG.crossfade.fade_steps)
        duration = max(100, CONFIG.crossfade.duration_ms)
        delay = duration / steps / 1000
        delta = (end - start) / steps
        current = start
        for _ in range(steps):
            current += delta
            vol = int(max(0, min(200, current)))
            try:
                await player.set_volume(vol)
            except Exception:
                return
            await asyncio.sleep(delay)

    async def _schedule_fade_out(self, player: VectoPlayer, track: lavalink.AudioTrack) -> None:
        """Wait until the end of the track and fade out before transition."""
        duration = getattr(track, "duration", 0) or 0
        fade_ms = min(CONFIG.crossfade.duration_ms, max(0, duration))
        if duration <= fade_ms or fade_ms <= 0:
            return
        identifier = getattr(track, "identifier", None)
        wait = max((duration - fade_ms) / 1000, 0)
        await asyncio.sleep(wait)
        if getattr(player, "current", None) is None or getattr(player.current, "identifier", None) != identifier:
            return
        start_volume = player.volume
        floor = max(0, min(player.volume, CONFIG.crossfade.floor_volume))
        await self._ramp_volume(player, int(start_volume), int(floor))
        player.store("crossfade_restore_volume", start_volume)

    async def _apply_adaptive_mastering(self, player: VectoPlayer) -> None:
        """Apply adaptive mastering EQ if enabled in guild profile."""
        profile_manager = getattr(self.bot, "profile_manager", None)
        if not profile_manager:
            return

        profile = profile_manager.get(player.guild_id)
        enabled = getattr(profile, "adaptive_mastering", False)

        cached = player.fetch("adaptive_mastering_enabled")
        if cached == enabled:
            return

        player.store("adaptive_mastering_enabled", enabled)
        try:
            if enabled:
                # "Mastering" EQ: Slight V-shape for clarity and punch
                bands = [
                    (0, 0.15), (1, 0.1), (2, 0.05),   # Lows
                    (12, 0.05), (13, 0.1), (14, 0.15) # Highs
                ]
                await player.set_filter(lavalink.Equalizer(bands))  # type: ignore[arg-type]
                logger.debug("Applied adaptive mastering for guild %s", player.guild_id)
            else:
                await player.remove_filter(lavalink.Equalizer)
                logger.debug("Removed adaptive mastering for guild %s", player.guild_id)
        except Exception as exc:
            logger.warning("Failed to toggle adaptive mastering for guild %s: %s", player.guild_id, exc)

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

        # Crossfade fade-in and scheduling
        if crossfade_enabled:
            self._cancel_fade_task(player.guild_id)
            restore_volume = player.fetch("crossfade_restore_volume") or player.volume
            current_volume = player.volume
            if current_volume < restore_volume:
                ramp_task = self._ramp_volume(player, current_volume, restore_volume)
                asyncio.create_task(ramp_task)
            fade_task = self._schedule_fade_out(player, track)
            self._fade_tasks[player.guild_id] = asyncio.create_task(fade_task)
        else:
            if previous_crossfade:
                self._cancel_fade_task(player.guild_id)
            player.store("crossfade_restore_volume", None)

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

        if autoplay_service:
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
        if announcement_style == "minimal" and not answered and not self._is_music_channel(channel):
            if await option(self.bot, player.guild_id, "playerMessage") != "on_request":
                message = f"🎶 **{t('Now playing', lang)}:** {track.title} — `{track.author}`"
                try:
                    await channel.send(message, silent=True, suppress_embeds=True, allowed_mentions=discord.AllowedMentions.none())
                except Exception as exc:
                    logger.error("Failed to send minimal now playing message: %s", exc)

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

    @lavalink.listener(TrackStuckEvent)
    async def on_track_stuck(self, event: TrackStuckEvent) -> None:
        if not getattr(event, "player", None):
            return
        logger.warning("Track stuck: %s", event.track.title)
        player: VectoPlayer = event.player  # type: ignore[assignment]
        await player.skip()

    @lavalink.listener(TrackExceptionEvent)
    async def on_track_exception(self, event: TrackExceptionEvent) -> None:
        if not getattr(event, "player", None):
            return
        logger.error("Track exception: %s", event.message)
        player: VectoPlayer = event.player  # type: ignore[assignment]
        await player.skip()

    @lavalink.listener(QueueEndEvent)
    async def on_queue_end(self, event: QueueEndEvent) -> None:
        """Notify the channel when the queue has been exhausted."""
        if not getattr(event, "player", None):
            return

        player: VectoPlayer = event.player  # type: ignore[assignment]
        channel = self._channel(player)
        if not channel or player.fetch("quiz"):
            return
        self._cancel_fade_task(player.guild_id)

        profile_manager = getattr(self.bot, "profile_manager", None)
        settings_service = getattr(self.bot, "server_settings", None)
        autoplay = player.fetch("autoplay_enabled")
        if autoplay is None and profile_manager:
            autoplay = profile_manager.get(player.guild_id).autoplay
            player.store("autoplay_enabled", autoplay)
        if autoplay:
            plan_label = "current"
            if settings_service:
                ai_allowed = await settings_service.allows_ai_recommendations(player.guild_id)
                plan_label = (await settings_service.tier(player.guild_id)).capitalize() or "Pro"
            else:
                ai_allowed = True
            if not ai_allowed:
                lang, factory = self._language_and_factory(channel)
                try:
                    await channel.send(
                        embed=factory.warning(
                            t("Autoplay is part of the Pro plan", lang),
                            t("You can change the plan of this server in the Control Panel.", lang),
                        ),
                        silent=True,
                    )
                except Exception as exc:
                    logger.error("Failed to send autoplay tier warning: %s", exc)
                await self._moderator_alert(
                    player.guild_id,
                    "Autoplay blocked because the current plan does not include AI recommendations.",
                    tier=plan_label,
                )
                return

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
                                (t for t in tracks if getattr(t, "identifier", None) != meta_identifier),
                                tracks[0],
                            )
                            recommendation.requester = getattr(self.bot.user, "id", 0)

            if recommendation:
                if settings_service:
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
                        return
                    filtered_tracks, allowed_sources, level = await settings_service.filter_tracks_for_guild(
                        player.guild_id,
                        [recommendation],
                    )
                    if not filtered_tracks:
                        source = source_name(recommendation)
                        logger.info(
                            "Skipping autoplay recommendation for guild %s due to source policy (source=%s, plan=%s).",
                            player.guild_id,
                            source,
                            level,
                        )
                        return
                    recommendation = filtered_tracks[0]
                if recommendation:
                    player.add(requester=getattr(self.bot.user, "id", 0), track=recommendation)  # type: ignore
                    try:
                        await player.play()
                    except Exception as exc:  # pragma: no cover - lavalink behaviour
                        logger.error("Failed to start autoplay track: %s", exc)
                    else:
                        lang, factory = self._language_and_factory(channel)
                        bot_logger = getattr(self.bot, "logger", None)
                        if bot_logger:
                            bot_logger.info(
                                "Autoplay queued '%s' (%s) for guild %s",
                                getattr(recommendation, "title", "Unknown"),
                                getattr(recommendation, "identifier", "unknown"),
                                player.guild_id,
                            )
                        # The player message names the song and says "Autoplay", so one message is enough.
                        if not await self._one_message(player):
                            try:
                                await channel.send(
                                    embed=factory.primary(
                                        t("Autoplay goes on with", lang),
                                        f"**{recommendation.title}** — `{recommendation.author}`",
                                    ),
                                    silent=True,
                                )
                            except Exception as exc:
                                logger.error("Failed to send autoplay announcement: %s", exc)
                        await self._record_compliance(
                            player,
                            "autoplay_continue",
                            {
                                "title": getattr(recommendation, "title", "Unknown"),
                                "author": getattr(recommendation, "author", "Unknown"),
                                "identifier": getattr(recommendation, "identifier", None),
                            },
                        )
                        return

        if not self._is_music_channel(channel):
            lang, factory = self._language_and_factory(channel)
            title = say(self.bot, player.guild_id, "That was the last song", lang)
            fades: Dict[str, Any] = {"delete_after": LAST_SONG_SECONDS} if await self._one_message(player) else {}
            try:
                await channel.send(embed=factory.primary(title, t("Add more with `/play`.", lang)), silent=True, **fades)
            except Exception as exc:
                logger.error("Failed to send queue finished message: %s", exc)
        await self._emit_queue_event(
            player,
            "queue_finished",
            {
                "last_track": player.fetch("last_track_metadata"),
                "autoplay_active": False,
            },
        )
        await self._publish_queue_state(player, "queue_end")
        await self._record_compliance(
            player,
            "queue_finished",
            {"remaining": len(getattr(player, "queue", []))},
        )
        await self._record_analytics(
            player,
            "queue_finished",
            {"remaining": len(getattr(player, "queue", []))},
        )

    @lavalink.listener()
    async def on_track_end(self, event: TrackEndEvent) -> None:
        """Report load failures so users understand why playback stopped."""
        if not isinstance(event, TrackEndEvent) or not getattr(event, "player", None):
            return
        player: VectoPlayer = event.player  # type: ignore[assignment]
        self._cancel_fade_task(player.guild_id)

        if event.reason == "LOAD_FAILED":
            channel = self._channel(player)
            if not channel:
                return
            lang, _factory = self._language_and_factory(channel)
            try:
                sentence = say(self.bot, player.guild_id, "I couldn't play this song. It may no longer be available.", lang)
                await channel.send(sentence, silent=True, delete_after=ERROR_SECONDS)
            except Exception as exc:
                logger.error("Failed to send load failure message: %s", exc)
            track = getattr(player, "current", None)
            track_payload = None
            if track:
                track_payload = {
                    "title": getattr(track, "title", None),
                    "author": getattr(track, "author", None),
                    "identifier": getattr(track, "identifier", None),
                }
            await self._incident_alert(
                player.guild_id,
                "Playback failed to load a track.",
                priority=True,
                track=track_payload,
            )
            await self._record_compliance(
                player,
                "track_load_failed",
                {"track": track_payload},
            )
            await self._record_analytics(
                player,
                "track_load_failed",
                {"track": track_payload},
            )


async def setup(bot: commands.Bot) -> None:
    """Register the cog with the bot."""
    await bot.add_cog(MusicEvents(bot))
