from __future__ import annotations

import asyncio
import re
from types import SimpleNamespace
from datetime import datetime
from typing import Any, Dict, List, Optional, Set, Tuple, TYPE_CHECKING

import discord
import lavalink
from discord import app_commands
from discord.ext import commands

from src.services.lavalink_service import LavalinkVoiceClient
from src.services.profile_service import start_volume
from src.services.server_settings_service import QueueCapacity, ServerSettingsService
from src.services.song_rules import ask_listeners, listeners_of, mode_of, verdict
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t, tn
from src.utils.permissions import permission_lines
from src.utils.replies import send_private
from src.utils.time import ms_to_clock
from src.utils.tracks import LOOP_NAMES, load_kind
from lavalink.errors import ClientError

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")
MSG_NOT_CONNECTED = mark("I'm not in a voice channel.")
MSG_NOTHING_PLAYING = mark("Nothing is playing right now.")
MSG_NO_MUSIC_SERVER = mark("I can't reach the music server right now. Please try again in a few minutes.")

if TYPE_CHECKING:
    from src.services.queue_copilot_service import QueueCopilotService
    from src.services.server_settings_service import ServerSettingsService
    from src.services.dj_permission_service import DJPermissionManager
    from src.services.queue_telemetry_service import QueueTelemetryService
    from src.services.profile_service import GuildProfileManager
    from src.services.queue_sync_service import QueueSyncService
    from src.services.shard_supervisor import ShardSupervisor
    from src.services.alert_service import AlertService
    from src.services.automation_audit_service import AutomationAuditService
    from src.services.command_throttle_service import CommandThrottleService
    from src.services.analytics_export_service import AnalyticsExportService

URL_REGEX = re.compile(r"https?://", re.IGNORECASE)
VOICE_PERMISSIONS = ("connect", "speak", "view_channel")
# Discord wants an answer within three seconds.
SETTINGS_LOOKUP_SECONDS = 1.0
# Discord accepts changes to an answer for 15 minutes.
VOTE_BUTTON_SECONDS = 600




class MusicControls(commands.Cog):
    """Slash commands for managing playback, volume and queue behaviour."""

    def __init__(self, bot: commands.Bot):
        from typing import cast, Any
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)

    # ------------------------------------------------------------------ helpers
    def _telemetry(self) -> Optional[QueueTelemetryService]:
        return getattr(self.bot, "queue_telemetry", None)

    def _settings_service(self) -> Optional[ServerSettingsService]:
        return getattr(self.bot, "server_settings", None)

    def _queue_sync_service(self) -> Optional[QueueSyncService]:
        return getattr(self.bot, "queue_sync", None)

    def _shard_supervisor(self) -> Optional[ShardSupervisor]:
        return getattr(self.bot, "shard_supervisor", None)

    def _alert_service(self) -> Optional[AlertService]:
        return getattr(self.bot, "alerts", None)

    def _automation_audit_service(self) -> Optional[AutomationAuditService]:
        return getattr(self.bot, "automation_audit", None)

    def _command_throttle_service(self) -> Optional[CommandThrottleService]:
        return getattr(self.bot, "command_throttle", None)

    def _analytics_export_service(self) -> Optional[AnalyticsExportService]:
        return getattr(self.bot, "analytics_export", None)

    def _queue_copilot_service(self) -> Optional[QueueCopilotService]:
        return getattr(self.bot, "queue_copilot", None)

    async def _ensure_lavalink_available(
        self, inter: discord.Interaction, factory: EmbedFactory
    ) -> bool:
        """Make sure at least one Lavalink node is reachable before connecting."""
        manager = getattr(self.bot, "lavalink_manager", None)
        try:
            if manager:
                await manager.ensure_ready()
        except Exception as exc:  # pragma: no cover - defensive
            bot_logger = getattr(self.bot, "logger", None)
            if bot_logger:
                bot_logger.debug("Failed to ensure Lavalink readiness: %s", exc)

        client = getattr(self.bot, "lavalink", None)
        available_nodes = []
        if client and getattr(client, "node_manager", None):
            available_nodes = getattr(client.node_manager, "available_nodes", [])  # type: ignore[attr-defined]

        if available_nodes:
            return True

        await send_private(inter, factory.error(t(MSG_NO_MUSIC_SERVER, factory.lang)))
        return False

    async def _publish_queue_state(
        self,
        player: Optional[lavalink.DefaultPlayer],
        reason: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        service = self._queue_sync_service()
        if service and player:
            await service.publish_state(player.guild_id, player, reason, metadata=metadata)

    async def _apply_player_region(self, guild_id: int, player: Optional[lavalink.DefaultPlayer]) -> None:
        if not player:
            return
        settings = self._settings_service()
        manager = getattr(self.bot, "lavalink_manager", None)
        if not settings or not manager:
            return
        try:
            region = await settings.lavalink_region(guild_id)
        except Exception:
            region = "auto"
        await manager.route_player(player, region)

    async def _throttle_command(self, inter: discord.Interaction, bucket: str) -> bool:
        service = self._command_throttle_service()
        if not service or not inter.guild:
            return True
        allowed, retry_after = await service.allow(inter.guild.id, bucket)
        if allowed:
            return True
        lang = language_for(inter)
        message = EmbedFactory(inter.guild.id, lang).warning(
            t("Too many commands at once", lang),
            tn("Please try again in {count} second.", "Please try again in {count} seconds.", int(retry_after), lang),
        )
        if inter.response.is_done():
            await inter.followup.send(embed=message, ephemeral=True)
        else:
            await inter.response.send_message(embed=message, ephemeral=True)
        await self._record_automation_action(
            inter.guild.id,
            action="command_throttled",
            origin=bucket,
            metadata={"command": bucket, "retryAfter": float(retry_after or 0)},
            category="throttle",
        )
        return False

    async def _record_analytics(self, guild_id: int, event: str, payload: Dict[str, Any]) -> None:
        service = self._analytics_export_service()
        if service:
            await service.record_event(guild_id, event, payload)

    def _profile_manager(self) -> Optional[GuildProfileManager]:
        return getattr(self.bot, "profile_manager", None)

    async def _record_compliance(self, guild_id: int, event: str, details: Dict[str, Any]) -> None:
        service = self._alert_service()
        if service:
            await service.record_compliance(guild_id, event, details)

    async def _record_automation_action(
        self,
        guild_id: int,
        *,
        action: str,
        origin: str,
        metadata: Dict[str, Any],
        category: str = "queue",
    ) -> None:
        service = self._automation_audit_service()
        if not service:
            return
        shard_id = None
        guild = self.bot.get_guild(guild_id)
        if guild:
            shard_id = getattr(guild, "shard_id", None)
        description = self._automation_description(action, origin, metadata)
        await service.record_action(
            guild_id,
            action=action,
            category=category,
            description=description,
            metadata={**metadata, "origin": origin},
            shard_id=shard_id,
        )

    async def _notify_capacity_block(self, guild_id: int, capacity: QueueCapacity) -> None:
        service = self._alert_service()
        if service:
            message = "Queue limit reached; additional tracks were blocked."
            await service.moderator_alert(
                guild_id,
                message,
                limit=capacity.limit,
                remaining=capacity.remaining,
                tier=capacity.plan_label(),
            )

    async def _automation_mode(self, guild_id: int) -> str:
        service = self._settings_service()
        if not service:
            return "off"
        try:
            mode = await service.automation_mode(guild_id)
        except Exception:
            mode = "off"
        supervisor = self._shard_supervisor()
        if supervisor and hasattr(supervisor, "update_automation_for_guild"):
            supervisor.update_automation_for_guild(guild_id, mode)
        return mode

    async def _automation_window_allows(self, guild_id: int) -> bool:
        service = self._settings_service()
        if not service:
            return True
        try:
            window = await service.automation_window(guild_id)
        except Exception:
            window = None
        if not window:
            return True
        start, end = window
        now_minutes = datetime.utcnow().hour * 60 + datetime.utcnow().minute
        if start <= end:
            return start <= now_minutes <= end
        return now_minutes >= start or now_minutes <= end

    async def _apply_automation_rules(
        self,
        guild_id: int,
        player: Optional[lavalink.DefaultPlayer],
        event: str,
    ) -> None:
        if not player:
            return
        mode = await self._automation_mode(guild_id)
        if mode == "off":
            return
        if not await self._automation_window_allows(guild_id):
            return
        queue_changed = False
        trimmed = 0
        if mode in {"smart", "full"}:
            trimmed = self._dedupe_queue(player)
            if trimmed:
                queue_changed = True
                await self._record_automation_action(
                    guild_id,
                    action="queue_trim",
                    origin=event,
                    metadata={"removed": trimmed, "remaining": len(player.queue)},
                )
        auto_started = False
        if mode == "full" and not player.is_playing and player.queue:
            try:
                player.store("suppress_next_announcement", True)
                await player.play()
                queue_changed = True
                auto_started = True
            except Exception:
                pass
        if auto_started:
            await self._record_automation_action(
                guild_id,
                action="auto_restart",
                origin=event,
                metadata={"queueLength": len(player.queue)},
            )
        if queue_changed and self.bot.logger:
            self.bot.logger.info("Automation (%s) adjusted queue for guild %s (%s).", mode, guild_id, event)

    @staticmethod
    def _automation_description(action: str, origin: str, metadata: Dict[str, Any]) -> str:
        if action == "queue_trim":
            removed = int(metadata.get("removed") or 0)
            return f"Removed {removed} duplicate track(s) during {origin}."
        if action == "auto_restart":
            queue_length = metadata.get("queueLength")
            return f"Restarted playback automatically via {origin} ({queue_length} track(s) queued)."
        if action == "command_throttled":
            retry = metadata.get("retryAfter", 0)
            command = metadata.get("command") or origin
            return f"Throttled `{command}` for {int(retry)}s to protect shard capacity."
        return f"Automation recorded {action} via {origin}."

    @staticmethod
    def _dedupe_queue(player: lavalink.DefaultPlayer) -> int:
        queue = list(getattr(player, "queue", []))
        seen = set()
        removed = 0
        cleaned = []
        for track in queue:
            identifier = getattr(track, "identifier", None)
            if identifier and identifier in seen:
                removed += 1
                continue
            if identifier:
                seen.add(identifier)
            cleaned.append(track)
        if removed:
            player.queue.clear()
            for track in cleaned:
                player.queue.append(track)
        return removed
    async def _collaboration_guard(self, inter: discord.Interaction, mode: str = "auto") -> Optional[str]:
        """Return an error if this person may not add songs."""
        service = self._settings_service()
        if not service or not inter.guild or mode in ("everyone", "vote"):
            return None
        if mode == "auto" and await service.is_collaborative(inter.guild.id):
            return None

        lang = language_for(inter)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if member.guild_permissions.manage_guild or member.guild_permissions.administrator:
            return None
        manager = getattr(self.bot, "dj_permissions", None)
        if manager and (manager.is_dj if mode == "dj" else manager.has_access)(inter.guild.id, member):
            return None

        if manager:
            role_ids = manager.get_roles(inter.guild.id)
            mentions = []
            for role_id in role_ids:
                role = inter.guild.get_role(role_id)
                if role:
                    mentions.append(role.mention)
            if mentions:
                roles = ", ".join(mentions)
                return t(
                    "Only people with a DJ role ({roles}) or the `Manage Server` permission can add songs here.",
                    lang,
                    roles=roles,
                )
        return t(
            "Only DJs can add songs here. An admin can open the queue for everyone with `/settings collaborative`.",
            lang,
        )

    async def _guard_queue_capacity(
        self, guild_id: int, existing: int, to_add: int
    ) -> tuple[bool, Optional[QueueCapacity]]:
        service = self._settings_service()
        if not service:
            return True, None
        capacity = await service.check_queue_capacity(
            guild_id,
            existing_tracks=existing,
            tracks_to_add=to_add,
        )
        return capacity.allowed, capacity

    @staticmethod
    def _queue_limit_message(capacity: QueueCapacity, lang: str) -> str:
        if capacity.remaining <= 0:
            return t(
                "The queue is full, it holds up to {limit} songs. Remove some songs or switch to a bigger plan.",
                lang,
                limit=capacity.limit,
            )
        return tn(
            "There is only room for {count} more song, the queue holds up to {limit}. "
            "Add fewer songs or switch to a bigger plan.",
            "There is only room for {count} more songs, the queue holds up to {limit}. "
            "Add fewer songs or switch to a bigger plan.",
            capacity.remaining,
            lang,
            limit=capacity.limit,
        )

    async def _apply_source_policy(
        self,
        guild: Optional[discord.Guild],
        tracks: List[lavalink.AudioTrack],
    ) -> tuple[List[lavalink.AudioTrack], Optional[Set[str]]]:
        service = self._settings_service()
        if not service or not guild or not tracks:
            return tracks, None
        filtered, allowed, _level = await service.filter_tracks_for_guild(guild.id, tracks)
        return filtered, allowed

    @staticmethod
    def _format_allowed_sources(allowed: Optional[Set[str]], lang: str) -> str:
        if not allowed:
            return t("all sources", lang)
        return ", ".join(sorted(name.replace("_", " ").title() for name in allowed))

    def _source_policy_blocked(self, allowed: Optional[Set[str]], lang: str) -> str:
        return t(
            "This server can only play songs from these sources: {sources}.",
            lang,
            sources=self._format_allowed_sources(allowed, lang),
        )

    def _source_policy_warning(self, removed: int, allowed: Optional[Set[str]], lang: str) -> str:
        return tn(
            "{count} song was left out. This server can only play songs from these sources: {sources}.",
            "{count} songs were left out. This server can only play songs from these sources: {sources}.",
            removed,
            lang,
            sources=self._format_allowed_sources(allowed, lang),
        )

    def _track_payload(self, track: Optional[lavalink.AudioTrack]) -> Optional[Dict[str, Any]]:
        if not track:
            return None
        return {
            "title": track.title,
            "author": track.author,
            "identifier": getattr(track, "identifier", None),
            "uri": getattr(track, "uri", None),
            "duration": getattr(track, "duration", None),
            "requester": getattr(track, "requester", None),
        }

    async def _emit_queue_event(
        self,
        inter: discord.Interaction,
        *,
        event: str,
        track: Optional[lavalink.AudioTrack],
    ) -> None:
        service = self._telemetry()
        if not service or not inter.guild:
            return
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        payload = {
            "track": self._track_payload(track),
            "actor_id": inter.user.id if inter.user else None,
        }
        if player:
            payload.update(self._queue_metrics(player))
        await service.emit(
            event=event,
            guild_id=inter.guild.id,
            shard_id=inter.guild.shard_id if inter.guild else None,
            payload=payload,
        )

    @staticmethod
    def _queue_metrics(player: Optional[lavalink.DefaultPlayer]) -> Dict[str, int]:
        if not player:
            return {}
        queue = list(getattr(player, "queue", []))
        queue_length = len(queue)
        queue_duration = sum(max(0, int(getattr(track, "duration", 0) or 0)) for track in queue)
        return {"queue_length": queue_length, "queue_duration_ms": queue_duration}

    def _dj_manager(self) -> Optional[DJPermissionManager]:
        return getattr(self.bot, "dj_permissions", None)

    async def _skip_mode(self, inter: discord.Interaction) -> str:
        """Return the server's rule for skipping. Without an answer in time the DJ roles decide."""
        service = self._settings_service()
        if not service or not inter.guild:
            return "auto"
        lookup = asyncio.ensure_future(service.skip_mode(inter.guild.id))
        try:
            # Shielded: a slow answer still reaches the cache and counts for the next skip.
            return await asyncio.wait_for(asyncio.shield(lookup), SETTINGS_LOOKUP_SECONDS)
        except Exception as exc:
            lookup.add_done_callback(lambda done: done.cancelled() or done.exception())
            bot_logger = getattr(self.bot, "logger", None)
            if bot_logger:
                bot_logger.warning("Could not read who may skip in guild %s: %r", inter.guild.id, exc)
            return "auto"

    def _require_dj(self, inter: discord.Interaction, *, strict: bool = False) -> Optional[str]:
        """Return an error message if the invoker lacks DJ permissions.

        Without DJ roles everyone passes, unless ``strict`` leaves it to admins.
        """
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        manager = self._dj_manager()
        if not manager:
            return None
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        allowed = manager.is_dj if strict else manager.has_access
        if allowed(inter.guild.id, member):
            return None
        role_ids = manager.get_roles(inter.guild.id)
        mentions = []
        for role_id in role_ids:
            role = inter.guild.get_role(role_id)
            if role:
                mentions.append(role.mention)
        if mentions:
            roles_text = ", ".join(mentions)
            return t(
                "You need a DJ role ({roles}) or the `Manage Server` permission for this.", lang, roles=roles_text
            )
        return t("Only DJs can do this. An admin can choose the DJ roles with `/dj add-role`.", lang)

    async def _prepare_dj_command(self, inter: discord.Interaction, *, check_playing: bool = True, rule: str = "auto") -> tuple[Optional[EmbedFactory], Optional[lavalink.DefaultPlayer]]:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(t(MSG_GUILD_ONLY, lang), ephemeral=True)
            return None, None
        if rule != "everyone" and (error := self._require_dj(inter, strict=rule == "dj")) is not None:
            await inter.response.send_message(embed=factory.error(error), ephemeral=True)
            return None, None
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if not player:
            await inter.response.send_message(embed=factory.warning(t(MSG_NOT_CONNECTED, lang)), ephemeral=True)
            return None, None
        if check_playing and not player.is_playing:
            await inter.response.send_message(embed=factory.warning(t(MSG_NOTHING_PLAYING, lang)), ephemeral=True)
            return None, None
        return factory, player

    async def _log_dj_action(self, inter: discord.Interaction, action: str, *, details: Optional[str] = None) -> None:
        manager = self._dj_manager()
        if manager and inter.guild:
            await manager.record_action(inter.guild.id, inter.user, action, details=details)

    def _requester_name(self, guild: Optional[discord.Guild], track: lavalink.AudioTrack) -> Optional[str]:
        """Return the display name for the stored requester if available."""
        requester_id = getattr(track, "requester", None)
        if not requester_id:
            return None
        if guild:
            member = guild.get_member(requester_id)
            if member:
                return member.display_name
        user = self.bot.get_user(requester_id)
        if user:
            return user.display_name
        return str(requester_id)

    @staticmethod
    def _progress_bar(position: int, duration: int, length: int = 24) -> str:
        """Render a textual progress bar used in now playing embeds."""
        if duration <= 0:
            return "▫" * length
        ratio = max(0.0, min(position / duration, 1.0))
        filled = int(ratio * length)
        bar = "▬" * filled
        if filled < length:
            bar += "🔘"
            bar += "▬" * (length - filled - 1)
        return bar

    def _permissions_summary(self, me: discord.Member, channel: discord.VoiceChannel, lang: str) -> Tuple[bool, str]:
        """Summarise voice permissions and indicate if any critical ones are missing."""
        perms = channel.permissions_for(me)
        complete = all(getattr(perms, name, False) for name in VOICE_PERMISSIONS)
        return complete, permission_lines(perms, VOICE_PERMISSIONS, lang)

    def _estimated_wait(self, player: lavalink.DefaultPlayer) -> int:
        """Estimate remaining queue time in milliseconds, including the current track."""
        wait = 0
        current = getattr(player, "current", None)
        if current:
            wait += max((current.duration or 0) - player.position, 0)
        wait += sum(track.duration or 0 for track in player.queue)
        return wait

    def _up_next_block(self, player: lavalink.DefaultPlayer, lang: str, limit: int = 5) -> str:
        """Return a formatted ``Up next`` list for embeds."""
        if not player.queue:
            return t("The queue is empty.", lang)
        lines = []
        for idx, track in enumerate(player.queue[:limit], start=1):
            duration = ms_to_clock(track.duration or 0)
            lines.append(f"`{idx}` {track.title} — {duration}")
        if len(player.queue) > limit:
            lines.append(t("… and {count} more", lang, count=len(player.queue) - limit))
        return "\n".join(lines)

    def _build_nowplaying_embed(
        self,
        player: lavalink.DefaultPlayer,
        guild: Optional[discord.Guild],
        factory: EmbedFactory,
    ) -> Optional[discord.Embed]:
        """Create a rich embed representing the currently playing track."""
        lang = factory.lang
        track = getattr(player, "current", None)
        if not track:
            return None

        progress_ms = player.position
        duration_ms = track.duration or 1
        progress = ms_to_clock(progress_ms)
        duration = ms_to_clock(duration_ms)
        bar = self._progress_bar(progress_ms, duration_ms)
        loop_state = t(LOOP_NAMES.get(getattr(player, "loop", 0), LOOP_NAMES[0]), lang)

        embed = factory.track_card(
            title=track.title,
            author=track.author,
            duration=duration,
            url=track.uri,
            requester=self._requester_name(guild, track),
            thumbnail=getattr(track, "artwork_url", None),
            footer_extra=f"{bar} • {progress} / {duration}",
        )
        embed.add_field(name=t("Source", lang), value=f"`{getattr(track, 'source_name', '–')}`", inline=True)
        embed.add_field(name=t("Volume", lang), value=f"`{player.volume}%`", inline=True)
        embed.add_field(name=t("Repeat", lang), value=loop_state, inline=True)
        waiting = tn("{count} song", "{count} songs", len(player.queue), lang)
        embed.add_field(name=t("Queue", lang), value=waiting, inline=True)
        status = t("⏸️ Paused", lang) if player.paused else t("🎶 Playing", lang)
        embed.add_field(name=t("Status", lang), value=status, inline=True)
        embed.add_field(name=t("Up next", lang), value=self._up_next_block(player, lang), inline=False)

        lyrics_service = getattr(self.bot, "lyrics_service", None)
        if lyrics_service:
            lyrics_payload = player.fetch("lyrics_payload")
            if lyrics_payload:
                snippet = lyrics_service.snippet(lyrics_payload, position_ms=progress_ms, lang=lang)
                if snippet:
                    embed.add_field(name=t("Lyrics", lang), value=snippet, inline=False)
        return embed

    def _tag_tracks(
        self, tracks: List[lavalink.AudioTrack], requester: Optional[discord.abc.User]
    ) -> List[lavalink.AudioTrack]:
        """Attach requester metadata to Lavalink track objects."""
        if requester:
            requester_id = requester.id
            for track in tracks:
                track.requester = requester_id
        return tracks

    async def _resolve(self, query: str) -> lavalink.LoadResult:
        query = query.strip()
        search_cache = getattr(self.bot, "search_cache", None)
        limits = getattr(self.bot, "search_limits", None)
        max_results = getattr(limits, "base_results", 5)
        if limits:
            try:
                latency = self.bot.latency * 1000
            except Exception:
                latency = 0
            shard_count = getattr(self.bot, "shard_count", 1) or 1
            players = len(getattr(self.bot.lavalink.player_manager, "players", {}))
            if latency > limits.high_latency_threshold_ms:
                max_results = max(limits.min_results, limits.base_results - 1)
            elif players > shard_count * 10:
                max_results = limits.min_results
            else:
                max_results = min(limits.max_results, limits.base_results + players // max(shard_count, 1))

        cached = None
        if URL_REGEX.match(query):
            result = await self.bot.lavalink.get_tracks(query)
            if getattr(result, "tracks", None):
                return result
        last: Optional[lavalink.LoadResult] = None
        if search_cache:
            cached = search_cache.get(query)
            if cached:
                load_type, tracks = cached
                return SimpleNamespace(load_type=load_type, tracks=tracks)  # type: ignore
        for prefix in ("ytsearch", "scsearch", "amsearch"):
            search_query = f"{prefix}:{query}" if prefix.endswith("search") else query
            result = await self.bot.lavalink.get_tracks(search_query)
            if getattr(result, "tracks", None):
                if max_results and len(result.tracks) > max_results:  # type: ignore
                    result.tracks = result.tracks[:max_results]  # type: ignore
                if search_cache:
                    payload = SimpleNamespace(
                        load_type=result.load_type,  # type: ignore
                        tracks=list(result.tracks),  # type: ignore
                    )
                    search_cache.set(query, payload)
                return result
            last = result
        if search_cache and last and getattr(last, "tracks", None):
            payload = SimpleNamespace(load_type=last.load_type, tracks=list(last.tracks))  # type: ignore
            search_cache.set(query, payload)
        return last or await self.bot.lavalink.get_tracks(query)

    async def _player(self, inter: discord.Interaction) -> Optional[lavalink.DefaultPlayer]:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)

        if not inter.guild:
            await inter.response.send_message(t(MSG_GUILD_ONLY, lang), ephemeral=True)
            return None

        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not member or not member.voice or not member.voice.channel:
            await send_private(inter, factory.error(t("Join a voice channel first, then I'll come along.", lang)))
            return None

        player = self.bot.lavalink.player_manager.get(inter.guild.id)

        me = inter.guild.me or inter.guild.get_member(self.bot.user.id)  # type: ignore[arg-type]
        if inter.guild.voice_client is None:
            channel: discord.VoiceChannel = member.voice.channel  # type: ignore
            if not me:
                await send_private(inter, factory.error(t("I couldn't check my permissions on this server. Please try again.", lang)))
                return None
            ok, summary = self._permissions_summary(me, channel, lang)
            if not ok:
                await send_private(inter, factory.error(summary, t("I'm missing permissions in your voice channel", lang)))
                return None
            if not await self._ensure_lavalink_available(inter, factory):
                return None
            try:
                await channel.connect(cls=LavalinkVoiceClient)  # type: ignore[arg-type]
            except ClientError as exc:
                bot_logger = getattr(self.bot, "logger", None)
                if bot_logger:
                    bot_logger.warning("Lavalink not available for guild %s: %s", inter.guild.id, exc)
                await send_private(
                    inter,
                    factory.error(t(MSG_NO_MUSIC_SERVER, lang)),
                )
                return None
            except Exception as exc:  # pragma: no cover - network/Discord behaviour
                bot_logger = getattr(self.bot, "logger", None)
                if bot_logger:
                    bot_logger.error("Voice connection failed for guild %s: %s", inter.guild.id, exc)
                await send_private(
                    inter,
                    factory.error(t("I couldn't join your voice channel. Please try again in a moment.", lang)),
                )
                return None
            player = self.bot.lavalink.player_manager.get(inter.guild.id)

        if not player:
            error_embed = factory.error(t(MSG_NO_MUSIC_SERVER, lang))
            await send_private(inter, error_embed)
            return None

        if not player.is_connected:
            for _ in range(20):
                if player.is_connected:
                    break
                await asyncio.sleep(0.1)

        player.text_channel_id = getattr(inter.channel, "id", None)
        manager = getattr(self.bot, "profile_manager", None)
        if manager:
            profile = manager.get(inter.guild.id)
            player.store("autoplay_enabled", profile.autoplay)
            player.store("announcement_style", profile.announcement_style)
            desired_volume = start_volume(self.bot, inter.guild.id)
            if player.volume != desired_volume:
                await player.set_volume(desired_volume)
        await self._apply_player_region(inter.guild.id, player)
        return player

    async def _apply_song_rules(
        self, inter: discord.Interaction, player: lavalink.DefaultPlayer, tracks: List[lavalink.AudioTrack]
    ) -> Tuple[List[lavalink.AudioTrack], Optional[str]]:
        """Leave out songs that are too long or over the limit per person, and say why."""
        service = self._settings_service()
        if not service or not hasattr(service, "song_rules"):
            return tracks, None
        rules = await service.song_rules(inter.guild.id)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        manager = self._dj_manager()
        is_dj = bool(manager and isinstance(member, discord.Member) and manager.is_dj(inter.guild.id, member))
        accepted, too_long, over = rules.pick(tracks, player.queue, inter.user.id, unlimited=is_dj)
        lang = language_for(inter, public=bool(accepted))
        lines = []
        if too_long and rules.max_ms:
            lines.append(tn("Songs here may be up to {count} minute long.", "Songs here may be up to {count} minutes long.", rules.max_ms // 60_000, lang))
        if over and rules.per_person:
            lines.append(tn("One person may have {count} song in the queue here.", "One person may have {count} songs in the queue here.", rules.per_person, lang))
        return accepted, "\n".join(lines) or None

    async def _ask_to_add(
        self, inter: discord.Interaction, player: lavalink.DefaultPlayer, tracks: List[lavalink.AudioTrack]
    ) -> None:
        """Let the listeners decide whether these songs go into the queue."""
        async def run() -> None:
            for track in tracks:
                player.add(track)
            if not player.current:
                await player.play()
            await self._publish_queue_state(player, "tracks_added", {"count": len(tracks)})

        label = f"**{tracks[0].title}** — `{tracks[0].author}`"
        if len(tracks) > 1:
            label += "\n" + t("… and {count} more", language_for(inter, public=True), count=len(tracks) - 1)
        await ask_listeners(self.bot, inter, player, "add", label, run)

    @staticmethod
    def _tidied_up(actions: List[str], lang: str) -> str:
        """Describe what the queue copilot did, one line per action such as ``deduped:3``."""
        lines = []
        for action in actions:
            name, count = action.split(":")
            if name == "deduped":
                lines.append(tn("{count} duplicate removed", "{count} duplicates removed", int(count), lang))
            elif name == "trimmed":
                lines.append(tn("{count} song was too long", "{count} songs were too long", int(count), lang))
            elif name == "reserved":
                lines.append(t("Different people take turns at the front", lang))
        return "\n".join(lines)

    # ------------------------------------------------------------------ commands
    @app_commands.command(name="play", description="Play a song or a playlist.")
    @app_commands.describe(query="A song title or a link to a song or playlist")
    async def play(self, inter: discord.Interaction, query: str) -> None:
        """Queue one or more tracks based on a search query or direct URL."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(t(MSG_GUILD_ONLY, lang), ephemeral=True)
            return
        if not await self._throttle_command(inter, "play"):
            return
        await inter.response.defer()

        add_mode = await mode_of(self.bot, inter.guild.id, "add")
        if inter.guild:
            collab_error = await self._collaboration_guard(inter, add_mode)
            if collab_error:
                await send_private(inter, factory.error(collab_error))
                return

        player = await self._player(inter)
        if not player:
            return

        results = await self._resolve(query)
        kind = load_kind(results)
        if kind == "error":
            await send_private(inter, factory.error(t("I couldn't load this song.", lang)))
            return
        if not results.tracks:
            await send_private(inter, factory.warning(t("I found nothing for this search.", lang)))
            return

        requester = inter.user if isinstance(inter.user, discord.abc.User) else None
        tracks = self._tag_tracks(results.tracks, requester)
        is_playlist = kind == "playlist"
        playlist_name = None
        if is_playlist:
            playlist_info = getattr(results, "playlist_info", None)
            playlist_name = getattr(playlist_info, "name", None)
            selected_idx = getattr(playlist_info, "selected_track", -1)
            if isinstance(selected_idx, int) and 0 <= selected_idx < len(tracks):
                # Align order to the playlist selection while keeping the original sequence intact.
                tracks = tracks[selected_idx:] + tracks[:selected_idx]

        public_lang = language_for(inter, public=True)
        policy_hint: Optional[str] = None
        original_track_count = len(tracks)
        if inter.guild:
            tracks, allowed_sources = await self._apply_source_policy(inter.guild, tracks)
            if not tracks:
                warning = factory.warning(
                    t("I can't play this source here", lang), self._source_policy_blocked(allowed_sources, lang)
                )
                await send_private(inter, warning)
                return
            if allowed_sources and len(tracks) < original_track_count:
                removed = original_track_count - len(tracks)
                policy_hint = self._source_policy_warning(removed, allowed_sources, public_lang)

        selected = tracks if is_playlist else tracks[:1]

        if not selected:
            await send_private(inter, factory.warning(t("I found nothing that I can play.", lang)))
            return

        selected, limit_hint = await self._apply_song_rules(inter, player, selected)
        if not selected:
            await send_private(inter, factory.warning(t("I can't add this song", lang), limit_hint))
            return

        if inter.guild:
            allowed, capacity = await self._guard_queue_capacity(
                inter.guild.id, len(player.queue), len(selected)
            )
            if not allowed and capacity:
                await self._notify_capacity_block(inter.guild.id, capacity)
                if not is_playlist or capacity.remaining <= 0:
                    warning = factory.warning(t("Not enough room in the queue", lang), self._queue_limit_message(capacity, lang))
                    await send_private(inter, warning)
                    return
                # The start of a long playlist is better than nothing.
                selected = selected[: int(capacity.remaining)]
                room = self._queue_limit_message(capacity, public_lang)
                limit_hint = f"{limit_hint}\n{room}" if limit_hint else room

        first = selected[0]
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        # Without music there is nobody to ask, the song starts at once.
        if add_mode == "vote" and player.current and isinstance(member, discord.Member):
            if verdict(self.bot, inter.guild.id, member, add_mode) == "vote":
                await self._ask_to_add(inter, player, selected)
                return

        should_start = not player.is_playing and not player.paused and not player.current

        for track in selected:
            player.add(track)

        copilot = self._queue_copilot_service()
        copilot_meta: Dict[str, Any] = {}
        if copilot and inter.guild:
            try:
                copilot_meta = await copilot.on_tracks_added(player, selected, guild_id=inter.guild.id)
            except Exception as exc:  # pragma: no cover - defensive
                bot_logger = getattr(self.bot, "logger", None)
                if bot_logger:
                    bot_logger.debug("Queue copilot failed: %s", exc)

        estimated_wait = self._estimated_wait(player)
        factory = EmbedFactory(inter.guild.id, public_lang)

        if should_start:
            player.store("suppress_next_announcement", True)
            await player.play()
            embed = factory.track_card(
                title=first.title,
                author=first.author,
                duration=ms_to_clock(first.duration),
                url=first.uri,
                requester=inter.user.display_name if requester else None,
                thumbnail=getattr(first, "artwork_url", None),
            )
            wait_text = t("Playing now", public_lang)
        else:
            embed = factory.success(t("Added to the queue", public_lang), f"**{first.title}** — `{first.author}`")
            wait_text = f"`{ms_to_clock(estimated_wait)}`"
        source = f"`{getattr(first, 'source_name', '–')}`"
        embed.add_field(name=t("Source", public_lang), value=source, inline=True)
        embed.add_field(name=t("Waiting time", public_lang), value=wait_text, inline=True)

        if len(selected) > 1:
            added = t("**{count}** songs added", public_lang, count=len(selected))
            embed.add_field(name=t("Queue", public_lang), value=added, inline=False)
        if is_playlist and playlist_name:
            embed.add_field(name=t("Playlist", public_lang), value=playlist_name, inline=True)
        embed.add_field(name=t("Up next", public_lang), value=self._up_next_block(player, public_lang), inline=False)
        if hints := "\n".join(hint for hint in (policy_hint, limit_hint) if hint):
            embed.add_field(name=t("Not everything was added", public_lang), value=hints, inline=False)

        meta: Dict[str, Any] = {"count": len(selected)}
        if copilot_meta.get("actions"):
            meta["copilot"] = copilot_meta
            tidied = self._tidied_up(copilot_meta["actions"], public_lang)
            embed.add_field(name=t("I tidied up the queue", public_lang), value=tidied, inline=False)
        await self._publish_queue_state(player, "tracks_added", meta)
        await inter.followup.send(embed=embed)
        if inter.guild:
            await self._apply_automation_rules(inter.guild.id, player, "play")
            await self._record_compliance(inter.guild.id, "queue_add", {"count": len(selected)})
            await self._record_analytics(
                inter.guild.id,
                "queue_add",
                {"count": len(selected), "policy_hint": bool(policy_hint)},
            )

    @app_commands.command(name="skip", description="Skip the current song.")
    async def skip(self, inter: discord.Interaction) -> None:
        """Skip the active track, or count a vote if the server has chosen that."""
        mode = await self._skip_mode(inter)
        if mode == "vote":
            await self.vote_to_skip(inter)
            return
        factory, player = await self._prepare_dj_command(inter, check_playing=True, rule=mode)
        if not factory or not player:
            return
        current = getattr(player, "current", None)
        await player.skip()
        await inter.response.send_message(embed=self._skipped_embed(player, factory), ephemeral=True)
        await self._after_skip(inter, player, current)

    @staticmethod
    def _skipped_embed(
        player: lavalink.DefaultPlayer, factory: EmbedFactory, track: Optional[lavalink.AudioTrack] = None
    ) -> discord.Embed:
        embed = factory.primary(t("Skipped", factory.lang), f"**{track.title}**" if track else None)
        remaining = tn("{count} song", "{count} songs", len(player.queue), factory.lang)
        embed.add_field(name=t("Queue", factory.lang), value=remaining, inline=True)
        return embed

    async def _after_skip(
        self,
        inter: discord.Interaction,
        player: lavalink.DefaultPlayer,
        current: Optional[lavalink.AudioTrack],
        *,
        action: str = "skip",
    ) -> None:
        """Record a skipped song everywhere."""
        details = f"{current.title} — {current.author}" if current else None
        await self._log_dj_action(inter, action, details=details)
        await self._emit_queue_event(inter, event="skip", track=current)
        await self._publish_queue_state(player, "skip")
        await self._apply_automation_rules(inter.guild.id, player, "skip")
        await self._record_compliance(inter.guild.id, "skip", {"track": self._track_payload(current)})
        await self._record_analytics(
            inter.guild.id,
            "skip",
            {"remaining": len(player.queue)},
        )

    @app_commands.command(name="voteskip", description="Vote to skip the current song.")
    async def voteskip(self, inter: discord.Interaction) -> None:
        """Skip once more than half of the listeners want to. DJs and admins skip at once."""
        await self.vote_to_skip(inter)

    async def vote_to_skip(self, inter: discord.Interaction, view: Optional[VoteSkipView] = None) -> None:
        """Count a vote from the command, or from the button of ``view``."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(t(MSG_GUILD_ONLY, lang), ephemeral=True)
            return
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        current = player.current if player else None
        if view and current is not view.track:
            await self._vote_is_over(inter, view, factory)
            return
        if not player or not player.is_playing or not current:
            message = MSG_NOTHING_PLAYING if player else MSG_NOT_CONNECTED
            await inter.response.send_message(embed=factory.warning(t(message, lang)), ephemeral=True)
            return
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            await inter.response.send_message(embed=factory.error(t(MSG_MEMBER_UNKNOWN, lang)), ephemeral=True)
            return
        manager = self._dj_manager()
        if manager and manager.is_dj(inter.guild.id, member):
            await self._skip_by_vote(inter, player, current, view, action="skip")
            return
        if await self._skip_mode(inter) == "dj" and (error := self._require_dj(inter, strict=True)) is not None:
            await inter.response.send_message(embed=factory.error(error), ephemeral=True)
            return

        channel = inter.guild.get_channel(player.channel_id) if player.channel_id else None
        if member.id not in getattr(channel, "voice_states", {}):
            await inter.response.send_message(
                embed=factory.warning(t("Join my voice channel to vote.", lang)), ephemeral=True
            )
            return
        listeners = await self._listeners(inter.guild, channel, player)  # type: ignore[arg-type]

        # No awaits from here to the skip, so that two votes at the same time cannot skip two songs.
        voted_track, votes = player.fetch("skip_votes") or (None, None)
        if voted_track is not current:
            votes = set()
        if player.current is not current or votes is None:  # None: the player is already switching
            await self._vote_is_over(inter, view, factory)
            return
        repeated = member.id in votes
        votes.add(member.id)
        player.store("skip_votes", (current, votes))
        missing = len(listeners) // 2 + 1 - len(votes & listeners)
        if missing <= 0:
            player.store("skip_votes", (current, None))
            try:
                await self._skip_by_vote(inter, player, current, view, action="voteskip")
            except Exception:
                player.store("skip_votes", (current, votes))
                raise
            return

        if repeated:
            voted = t("You have already voted.", lang)
            embed = factory.warning(t("Skip this song?", lang), f"{voted} {self._missing_votes(missing, lang)}")
            await inter.response.send_message(embed=embed, ephemeral=True)
            return
        public_lang = language_for(inter, public=True)
        embed = EmbedFactory(inter.guild.id, public_lang).primary(
            t("Skip this song?", public_lang), f"**{current.title}**\n{self._missing_votes(missing, public_lang)}"
        )
        if view:
            await inter.response.edit_message(embed=embed, view=view)
            return
        view = VoteSkipView(self, current, public_lang)
        view.origin = inter
        await inter.response.send_message(embed=embed, view=view)

    @staticmethod
    def _missing_votes(missing: int, lang: str) -> str:
        return tn("{count} more vote is needed.", "{count} more votes are needed.", missing, lang)

    async def _vote_is_over(
        self, inter: discord.Interaction, view: Optional[VoteSkipView], factory: EmbedFactory
    ) -> None:
        """Tell the user that the song has changed, and remove the button if there is one."""
        embed = factory.warning(t("This song is already over.", factory.lang))
        if not view:
            await inter.response.send_message(embed=embed, ephemeral=True)
            return
        view.stop()
        await inter.response.edit_message(view=None)
        await inter.followup.send(embed=embed, ephemeral=True)

    async def _skip_by_vote(
        self,
        inter: discord.Interaction,
        player: lavalink.DefaultPlayer,
        current: lavalink.AudioTrack,
        view: Optional[VoteSkipView],
        *,
        action: str,
    ) -> None:
        """Skip and answer. Only a DJ who skips with the command gets a private answer, like with ``/skip``."""
        await player.skip()
        private = action == "skip" and not view
        factory = EmbedFactory(player.guild_id, language_for(inter, public=not private))
        embed = self._skipped_embed(player, factory, current)
        if view:
            view.stop()
            await inter.response.edit_message(embed=embed, view=None)
        else:
            await inter.response.send_message(embed=embed, ephemeral=private)
        await self._after_skip(inter, player, current, action=action)

    async def _listeners(
        self,
        guild: discord.Guild,
        channel: discord.VoiceChannel | discord.StageChannel,
        player: lavalink.DefaultPlayer,
    ) -> Set[int]:
        """Return the IDs of the people in the voice channel."""
        return await listeners_of(self.bot, guild, channel, player)

    @app_commands.command(name="stop", description="Stop the music and empty the queue.")
    async def stop(self, inter: discord.Interaction) -> None:
        """Stop playback completely and clear the queue."""
        factory, player = await self._prepare_dj_command(inter, check_playing=False)
        if not factory or not player:
            return
        player.queue.clear()
        await player.stop()
        embed = factory.success(t("Stopped", factory.lang), t("The music is off and the queue is empty.", factory.lang))
        await inter.response.send_message(embed=embed, ephemeral=True)
        await self._log_dj_action(inter, "stop")
        await self._publish_queue_state(player, "stop")
        await self._apply_automation_rules(inter.guild.id, player, "stop")
        await self._record_compliance(inter.guild.id, "stop", {"remaining": len(player.queue)})
        await self._record_analytics(
            inter.guild.id,
            "stop",
            {"cleared": True},
        )

    @app_commands.command(name="pause", description="Pause the music.")
    async def pause(self, inter: discord.Interaction) -> None:
        """Pause the player."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return
        if player.paused:
            await inter.response.send_message(embed=factory.warning(t("The music is already paused.", factory.lang)), ephemeral=True)
            return
        await player.set_pause(True)
        embed = factory.primary(t("Paused", factory.lang))
        embed.add_field(name=t("Song", factory.lang), value=f"**{player.current.title}**", inline=False)  # type: ignore
        await inter.response.send_message(embed=embed, ephemeral=True)
        if player.current:
            await self._log_dj_action(inter, "pause", details=player.current.title)

    @app_commands.command(name="resume", description="Continue the paused music.")
    async def resume(self, inter: discord.Interaction) -> None:
        """Resume the player if it is paused."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return
        if not player.paused:
            await inter.response.send_message(embed=factory.warning(t("The music is not paused.", factory.lang)), ephemeral=True)
            return
        await player.set_pause(False)
        embed = factory.primary(t("Playing again", factory.lang))
        embed.add_field(name=t("Song", factory.lang), value=f"**{player.current.title}**", inline=False)  # type: ignore
        await inter.response.send_message(embed=embed, ephemeral=True)
        if player.current:
            await self._log_dj_action(inter, "resume", details=player.current.title)

    @app_commands.command(name="nowplaying", description="Show the current song. The message updates itself.")
    async def nowplaying(self, inter: discord.Interaction) -> None:
        """Display the currently playing track with live updates."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(t(MSG_GUILD_ONLY, lang), ephemeral=True)
            return
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if not player or not player.is_playing or not player.current:
            await inter.response.send_message(embed=factory.warning(t(MSG_NOTHING_PLAYING, lang)), ephemeral=True)
            return

        public_lang = language_for(inter, public=True)
        embed = self._build_nowplaying_embed(player, inter.guild, EmbedFactory(inter.guild.id, public_lang))
        if not embed:
            await inter.response.send_message(embed=factory.warning(t(MSG_NOTHING_PLAYING, lang)), ephemeral=True)
            return

        view = NowPlayingView(self, inter.guild.id, public_lang)
        await inter.response.send_message(embed=embed, view=view)
        message = await inter.original_response()
        await view.start(message)

    @app_commands.command(name="volume", description="Set the volume from 0 to 200 percent.")
    @app_commands.describe(level="Volume in percent, 100 is normal")
    async def volume(self, inter: discord.Interaction, level: app_commands.Range[int, 0, 200]) -> None:
        """Adjust the playback volume."""
        factory, player = await self._prepare_dj_command(inter, check_playing=False)
        if not factory or not player:
            return
        await player.set_volume(level)
        embed = factory.primary(t("Volume set to {level}%", factory.lang, level=level))
        await inter.response.send_message(embed=embed, ephemeral=True)
        await self._log_dj_action(inter, "volume", details=f"{level}%")

    @app_commands.command(name="volume-info", description="Show the current volume and the volume I start with.")
    async def volume_info(self, inter: discord.Interaction) -> None:
        """Display current volume plus the defaults that will be applied."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(
                embed=factory.warning(t(MSG_GUILD_ONLY, lang)),
                ephemeral=True,
            )
            return

        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        current_volume = getattr(player, "volume", None)

        profile_manager = self._profile_manager()
        profile = profile_manager.get(inter.guild.id) if profile_manager else None

        settings_service = self._settings_service()
        global_default = settings_service.global_default_volume() if settings_service else None
        guild_default = getattr(profile, "default_volume", None)
        applied_default = global_default or guild_default

        embed = factory.primary(t("Volume", lang))
        embed.add_field(
            name=t("Now", lang),
            value=f"`{current_volume}%`" if current_volume is not None else t(MSG_NOT_CONNECTED, lang),
            inline=True,
        )
        embed.add_field(
            name=t("When I join", lang),
            value=f"`{applied_default}%`" if applied_default is not None else t("Not set", lang),
            inline=True,
        )
        embed.add_field(
            name=t("Set for this server", lang),
            value=f"`{guild_default}%`" if guild_default is not None else t("Not set", lang),
            inline=True,
        )
        embed.add_field(
            name=t("Set in the Control Panel", lang),
            value=f"`{global_default}%`" if global_default is not None else t("Not set", lang),
            inline=True,
        )
        embed.set_footer(text=t("I use this volume every time I join a voice channel.", lang))

        await inter.response.send_message(embed=embed, ephemeral=True)

    @app_commands.command(name="loop", description="Repeat the current song or the whole queue.")
    @app_commands.choices(
        mode=[
            app_commands.Choice(name="Off", value=0),
            app_commands.Choice(name="Song", value=1),
            app_commands.Choice(name="Queue", value=2),
        ]
    )
    async def loop(self, inter: discord.Interaction, mode: app_commands.Choice[int]) -> None:
        """Set the loop mode for the player."""
        factory, player = await self._prepare_dj_command(inter, check_playing=False)
        if not factory or not player:
            return
        player.loop = mode.value  # type: ignore
        embed = factory.primary(t("Repeat: {mode}", factory.lang, mode=t(mode.name, factory.lang)))
        await inter.response.send_message(embed=embed, ephemeral=True)
        await self._log_dj_action(inter, "loop", details=mode.name)

    @app_commands.command(name="timeshift", description="Jump to a point in the current song.")
    @app_commands.describe(position="Minutes and seconds, for example 1:30")
    async def timeshift(self, inter: discord.Interaction, position: str):
        """Move to a timestamp within the current track without restarting playback."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return

        try:
            mins, secs = map(int, position.split(":"))
            if mins < 0 or secs < 0:
                raise ValueError(position)
            target = (mins * 60 + secs) * 1000
        except ValueError:
            await inter.response.send_message(
                embed=factory.error(t("Please write the time like this: `1:30`.", factory.lang)),
                ephemeral=True,
            )
            return

        if target >= player.current.duration:  # type: ignore[union-attr]
            await inter.response.send_message(
                embed=factory.warning(t("The song is not that long.", factory.lang)),
                ephemeral=True,
            )
            return

        await player.seek(target)
        embed = factory.primary(t("Jumped to {position}", factory.lang, position=position))
        await inter.response.send_message(embed=embed, ephemeral=True)
        await self._log_dj_action(inter, "timeshift", details=position)

    @app_commands.command(name="replay", description="Play the current song from the beginning.")
    async def replay(self, inter: discord.Interaction) -> None:
        """Restart the current track from the beginning."""
        factory, player = await self._prepare_dj_command(inter, check_playing=True)
        if not factory or not player:
            return
        await player.seek(0)
        embed = factory.primary(t("From the beginning", factory.lang), f"**{player.current.title}**")  # type: ignore
        await inter.response.send_message(embed=embed, ephemeral=True)
        if player.current:
            await self._log_dj_action(inter, "replay", details=player.current.title)


async def setup(bot: commands.Bot):
    await bot.add_cog(MusicControls(bot))


class NowPlayingView(discord.ui.View):
    """Auto-updating view for now playing embeds with playback controls."""

    def __init__(self, controls: MusicControls, guild_id: int, lang: str, *, timeout: float = 120.0):
        super().__init__(timeout=timeout)
        self.lang = lang
        self.refresh_button.label = t("Refresh", lang)
        self.controls = controls
        self.guild_id = guild_id
        self.message: Optional[discord.Message] = None
        self._auto_task: Optional[asyncio.Task] = None

    async def start(self, message: discord.Message):
        """Start the auto-refresh loop once the message is available."""
        self.message = message
        self._auto_task = asyncio.create_task(self._auto_update())

    async def refresh(self):
        """Re-render the embed with the latest playback state."""
        if not self.guild_id:
            return
        player = self.controls.bot.lavalink.player_manager.get(self.guild_id)
        factory = EmbedFactory(self.guild_id, self.lang)
        if player and player.is_playing and player.current:
            guild = self.controls.bot.get_guild(self.guild_id)
            embed = self.controls._build_nowplaying_embed(player, guild, factory)
            view = self
        else:
            embed = factory.warning(t(MSG_NOTHING_PLAYING, self.lang))
            view = None
            self.disable_all_items()
        if self.message and embed:
            try:
                await self.message.edit(embed=embed, view=view)
            except discord.HTTPException:
                pass

    async def _auto_update(self):
        """Periodically refresh the now playing embed."""
        try:
            while True:
                await asyncio.sleep(5)
                await self.refresh()
        except asyncio.CancelledError:
            pass

    async def on_timeout(self):
        """Stop auto updates when the view times out."""
        if self._auto_task:
            self._auto_task.cancel()
        self.disable_all_items()
        if self.message:
            try:
                await self.message.edit(view=None)
            except discord.HTTPException:
                pass

    def disable_all_items(self):
        """Gracefully disable every interactive component in the view."""
        for child in getattr(self, "children", []):
            try:
                setattr(child, "disabled", True)
            except AttributeError:
                pass

    @discord.ui.button(emoji="⏯️", style=discord.ButtonStyle.secondary, row=0)
    async def pause_resume(self, interaction: discord.Interaction, button: discord.ui.Button):
        """Toggle pause/resume."""
        if not self.guild_id:
            return
        player = self.controls.bot.lavalink.player_manager.get(self.guild_id)
        if player and player.paused:
            await self.controls.resume.callback(self.controls, interaction)  # type: ignore
        else:
            await self.controls.pause.callback(self.controls, interaction)  # type: ignore
        await self.refresh()

    @discord.ui.button(emoji="⏭️", style=discord.ButtonStyle.secondary, row=0)
    async def skip_track(self, interaction: discord.Interaction, button: discord.ui.Button):
        """Skip current track."""
        await self.controls.skip.callback(self.controls, interaction)  # type: ignore
        await self.refresh()

    @discord.ui.button(emoji="⏹️", style=discord.ButtonStyle.danger, row=0)
    async def stop_player(self, interaction: discord.Interaction, button: discord.ui.Button):
        """Stop playback."""
        await self.controls.stop.callback(self.controls, interaction)  # type: ignore
        await self.refresh()

    @discord.ui.button(emoji="🔁", style=discord.ButtonStyle.secondary, row=0)
    async def cycle_loop(self, interaction: discord.Interaction, button: discord.ui.Button):
        """Cycle loop mode."""
        player = self.controls.bot.lavalink.player_manager.get(self.guild_id)
        if not player:
            await interaction.response.send_message(t(MSG_NOT_CONNECTED, language_for(interaction)), ephemeral=True)
            return

        current = getattr(player, "loop", 0)
        next_mode = (current + 1) % 3
        choice = app_commands.Choice(name=LOOP_NAMES[next_mode], value=next_mode)

        await self.controls.loop.callback(self.controls, interaction, choice)  # type: ignore
        await self.refresh()

    @discord.ui.button(emoji="🔄", style=discord.ButtonStyle.primary, row=0)
    async def refresh_button(self, interaction: discord.Interaction, button: discord.ui.Button):
        """Allow users to refresh the embed on demand."""
        await self.refresh()
        if not interaction.response.is_done():
            await interaction.response.defer()


class VoteSkipView(discord.ui.View):
    """Button below a vote, so that others can join in without typing."""

    def __init__(self, controls: MusicControls, track: lavalink.AudioTrack, lang: str) -> None:
        super().__init__(timeout=VOTE_BUTTON_SECONDS)
        self.controls = controls
        self.track = track
        self.origin: Optional[discord.Interaction] = None
        self.skip_too.label = t("Skip too", lang)

    @discord.ui.button(emoji="⏭️", style=discord.ButtonStyle.primary)
    async def skip_too(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        await self.controls.vote_to_skip(interaction, self)

    async def on_timeout(self) -> None:
        """Remove the button, it no longer works."""
        if self.origin:
            try:
                await self.origin.edit_original_response(view=None)
            except discord.HTTPException:
                pass
