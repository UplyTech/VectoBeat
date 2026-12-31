from __future__ import annotations

import math
import secrets
from datetime import datetime, timezone
from typing import Any, Callable, Dict, List, Optional, TYPE_CHECKING
from urllib.parse import urlparse

import discord
import lavalink
from discord import app_commands
from discord.ext import commands

from src.services.playlist_service import PLAYLIST_STORAGE_LIMITS, PlaylistService, PlaylistStorageError
from src.services.server_settings_service import QueueCapacity
from src.services.song_rules import arrange, ask_listeners, mode_of, verdict
from src.utils.cards import card, plain
from src.utils.command_info import QUEUE, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t, tn
from src.utils.time import ms_to_clock
from src.utils.tracks import LOOP_NAMES, load_kind, visible_song
from src.utils.replies import send_short, short_answer
from src.utils.progress import SlashProgress
from src.utils.pagination import EmbedPaginator
from src.utils.youtube import LINK_REFUSED, refused

if TYPE_CHECKING:
    from src.services.dj_permission_service import DJPermissionManager
    from src.services.server_settings_service import ServerSettingsService
    from src.services.queue_sync_service import QueueSyncService
    from src.services.shard_supervisor import ShardSupervisor
    from src.services.alert_service import AlertService
    from src.services.automation_audit_service import AutomationAuditService
    from src.services.command_throttle_service import CommandThrottleService
    from src.services.analytics_export_service import AnalyticsExportService
    from src.services.queue_copilot_service import QueueCopilotService

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")
MSG_QUEUE_EMPTY = mark("The queue is empty.")
MSG_NO_SUCH_POSITION = mark("There is no song at this position.")
MSG_PLAYLISTS_NEED_PLAN = mark("Playlists come with the Starter plan. This server is on the Free plan.")
MSG_PLAYLISTS_UNAVAILABLE = mark("I can't reach the saved playlists right now. Please try again later.")
MSG_PLAYLIST_NAME = mark("The name needs 1 to 64 characters.")


def track_str(track: lavalink.AudioTrack) -> str:
    """Return a rich string describing a Lavalink track."""
    return f"**{track.title}** — `{track.author}` (`{ms_to_clock(track.duration)}`)"


def shuffle_tracks(tracks: list) -> None:
    for i in range(len(tracks) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        tracks[i], tracks[j] = tracks[j], tracks[i]


PLAN_LABELS = {
    "free": "Free",
    "starter": "Starter",
    "pro": "Pro",
    "enterprise": "Enterprise",
}


class QueueCommands(commands.Cog):
    """Queue management commands."""

    help_area = mark("Queue and playlists")
    help_place = 30

    def __init__(self, bot: commands.Bot):
        from typing import cast, Any
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)

    def _dj_manager(self) -> Optional[DJPermissionManager]:
        return getattr(self.bot, "dj_permissions", None)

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

    async def _publish_queue_state(
        self,
        guild_id: int,
        player: Optional[lavalink.DefaultPlayer],
        reason: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        service = self._queue_sync_service()
        if service and player:
            await service.publish_state(guild_id, player, reason, metadata=metadata)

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
            await inter.followup.send(view=card(message), ephemeral=True)
        else:
            await inter.response.send_message(view=card(message), ephemeral=True)
        await self._record_automation_action(
            inter.guild.id,
            action="command_throttled",
            origin=bucket,
            metadata={"command": bucket, "retryAfter": float(retry_after)},
            category="throttle",
        )
        return False

    async def _record_analytics(self, guild_id: int, event: str, payload: Dict[str, Any]) -> None:
        service = self._analytics_export_service()
        if service:
            await service.record_event(guild_id, event, payload)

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
            await service.moderator_alert(
                guild_id,
                "Queue limit reached; additional tracks were blocked.",
                limit=capacity.limit,
                remaining=capacity.remaining,
                tier=capacity.plan_label(),
            )

    async def _playlist_sync_enabled(self, guild_id: int) -> bool:
        service = self._settings_service()
        if not service:
            return False
        try:
            state = await service.get_settings(guild_id)
        except Exception as exc:  # pragma: no cover - network calls
            if self.bot.logger:
                self.bot.logger.debug("Failed to fetch server settings for playlist sync (%s): %s", guild_id, exc)
            return False
        tier = (state.tier or "free").lower()
        if tier not in {"starter", "pro", "enterprise"}:
            return False
        return bool(state.settings.get("playlistSync"))

    @staticmethod
    def _looks_like_url(value: str) -> bool:
        try:
            parsed = urlparse(value.strip())
        except ValueError:
            return False
        return parsed.scheme in {"http", "https"} and bool(parsed.netloc)

    async def _may_sort(self, inter: discord.Interaction, *, votes: bool = True) -> Optional[str]:
        """Return ``yes`` or ``vote``. Anybody else gets an answer and ``None`` is returned."""
        mode = await mode_of(self.bot, inter.guild.id, "sort")
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        decision = "dj"
        if self._dj_manager() and isinstance(member, discord.Member):
            decision = verdict(self.bot, inter.guild.id, member, mode)
        if decision == "yes" or (decision == "vote" and votes):
            return decision
        if (error := self._require_dj(inter, strict=mode in ("dj", "vote"))) is None:
            return "yes"
        await send_short(inter, error)
        return None

    async def _ask_to_sort(
        self, inter: discord.Interaction, player: lavalink.DefaultPlayer, action: str, label: str, change: Callable[[], None]
    ) -> None:
        """Let the listeners decide on a change to the queue."""
        async def run() -> None:
            change()
            await self._log_dj_action(inter, f"queue:{action}", details=label)
            await self._publish_queue_state(inter.guild.id, player, f"queue_{action}")

        await ask_listeners(self.bot, inter, player, "sort", label, run)

    def _require_dj(self, inter: discord.Interaction, *, strict: bool = False) -> Optional[str]:
        """Return an error message if the invoker lacks DJ permissions.

        Without DJ roles everyone passes, unless ``strict`` leaves it to admins.
        """
        lang = language_for(inter, public=True)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        manager = self._dj_manager()
        if not manager or not (strict or manager.has_restrictions(inter.guild.id)):
            return None
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if (manager.is_dj if strict else manager.has_access)(inter.guild.id, member):
            return None
        role_ids = manager.get_roles(inter.guild.id)
        mentions = []
        for role_id in role_ids:
            role = inter.guild.get_role(role_id)
            if role:
                mentions.append(role.mention)
        if mentions:
            roles = ", ".join(mentions)
            return t("You need a DJ role ({roles}) or the `Manage Server` permission for this.", lang, roles=roles)
        return t("Only DJs can do this. An admin can choose the DJ roles with `/dj add-role`.", lang)

    async def _log_dj_action(self, inter: discord.Interaction, action: str, *, details: Optional[str] = None) -> None:
        manager = self._dj_manager()
        if manager and inter.guild:
            await manager.record_action(inter.guild.id, inter.user, action, details=details)

    async def _player(self, guild: discord.Guild) -> Optional[lavalink.DefaultPlayer]:
        """Fetch the guild-specific Lavalink player instance."""
        player = self.bot.lavalink.player_manager.get(guild.id)
        await self._apply_player_region(guild.id, player)
        return player

    def _queue_summary(self, player: lavalink.DefaultPlayer, lang: str) -> str:
        """Summarise queue length and remaining playtime."""
        total_tracks = len(player.queue)
        duration = sum(track.duration or 0 for track in player.queue)
        duration += max((player.current.duration - player.position) if player.current else 0, 0)
        songs = tn("{count} song", "{count} songs", total_tracks, lang)
        return f"{songs} • {t('{time} left', lang, time=ms_to_clock(duration))}"

    @staticmethod
    def _plan_label(tier: str) -> str:
        return PLAN_LABELS.get(tier, tier.title())

    def _playlist_limit_message(self, tier: str, limit: int, lang: str) -> str:
        return t(
            "The {plan} plan holds up to {limit} playlists. Delete one you no longer need or switch to a bigger plan.",
            lang,
            plan=self._plan_label(tier),
            limit=limit,
        )

    def _playlist_service(self) -> PlaylistService:
        service = getattr(self.bot, "playlist_service", None)
        if not service:
            raise RuntimeError("PlaylistService not initialised on bot.")
        return service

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
        changed = False
        trimmed = 0
        if mode in {"smart", "full"}:
            trimmed = self._dedupe_queue(player)
            if trimmed:
                changed = True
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
                changed = True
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
        if changed and self.bot.logger:
            self.bot.logger.info("Automation (%s) adjusted queue for guild %s (%s).", mode, guild_id, event)

    @staticmethod
    def _automation_description(action: str, origin: str, metadata: Dict[str, Any]) -> str:
        if action == "queue_trim":
            removed_val = metadata.get("removed")
            removed = int(removed_val) if removed_val is not None else 0
            return f"Removed {removed} duplicate track(s) during {origin}."
        if action == "auto_restart":
            queue_length = metadata.get("queueLength")
            return f"Restarted playback automatically via {origin} ({queue_length} track(s) queued)."
        if action == "command_throttled":
            retry = metadata.get("retryAfter")
            command = metadata.get("command") or origin
            retry_val = float(retry) if retry is not None else 0.0
            return f"Throttled `{command}` for {int(retry_val)}s to protect shard capacity."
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

    async def _playlist_plan_state(self, guild_id: int) -> tuple[str, int]:
        service = self._settings_service()
        if not service:
            return "free", PLAYLIST_STORAGE_LIMITS["free"]
        state = await service.get_settings(guild_id)
        tier = (state.tier or "free").lower()
        cap = PLAYLIST_STORAGE_LIMITS.get(tier, PLAYLIST_STORAGE_LIMITS["starter"])
        return tier, cap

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

    @staticmethod
    def _ensure_manage_guild(inter: discord.Interaction) -> Optional[str]:
        """Ensure the invoking member can manage the guild."""
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if not member.guild_permissions.manage_guild:
            return t("You need the `Manage Server` permission for this.", lang)
        return None

    @app_commands.command(name="queue", description="Show the songs in the queue.",
                          extras=about(topic=QUEUE, place=1, words="upcoming list warteschlange liste reihenfolge"))
    async def queue(self, inter: discord.Interaction) -> None:
        """Display the queue using an embed paginator."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            error_embed = factory.error(t(MSG_GUILD_ONLY, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or (not player.queue and not player.current):
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        items: List[str] = []
        if current := visible_song(player):
            items.append(f"**{t('Now', lang)}** {track_str(current)}")
        items.extend(track_str(track) for track in player.queue)

        paginator = EmbedPaginator(
            entries=items,
            per_page=10,
            guild_id=inter.guild.id if inter.guild else None,
            lang=lang,
        )
        embed = paginator.make_embed()
        embed.description = "\n".join(items[:10])
        summary_text = self._queue_summary(player, lang)
        footer_text = embed.footer.text if embed.footer else None
        footer_icon = getattr(embed.footer, "icon_url", None) if embed.footer else None
        if footer_text:
            embed.set_footer(text=f"{footer_text} • {summary_text}", icon_url=footer_icon)
        else:
            embed.set_footer(text=summary_text, icon_url=None)
        await inter.response.send_message(view=card(embed, paginator), ephemeral=True)

    @staticmethod
    def _take_out(player: lavalink.DefaultPlayer, track: lavalink.AudioTrack) -> bool:
        """Remove this very song. It may have been played or removed since the vote began."""
        index = next((i for i, entry in enumerate(player.queue) if entry is track), None)
        if index is None:
            return False
        player.queue.pop(index)
        return True

    @app_commands.command(name="remove", description="Remove a song from the queue.",
                          extras=about(topic=QUEUE, place=4, words="delete entfernen löschen", example="3"))
    @app_commands.describe(index="Position in the queue, 1 is the next song")
    async def remove(self, inter: discord.Interaction, index: app_commands.Range[int, 1, 9999]) -> None:
        """Remove a track from the queue by its displayed index."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_remove"):
            return
        if not inter.guild:
            await inter.response.send_message(view=card(factory.error(t(MSG_GUILD_ONLY, lang))), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or not player.queue:
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        idx = index - 1
        if not 0 <= idx < len(player.queue):
            await short_answer(inter, MSG_NO_SUCH_POSITION)
            return

        if decision == "vote":
            wanted = player.queue[idx]
            label = t("Remove {song}", language_for(inter, public=True), song=track_str(wanted))
            await self._ask_to_sort(inter, player, "remove", label, lambda: self._take_out(player, wanted))
            return

        removed = player.queue.pop(idx)
        embed = factory.success(t("Removed", lang), track_str(removed))
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:remove", details=track_str(removed))
        await self._publish_queue_state(inter.guild.id, player, "queue_remove", {"index": idx})
        await self._apply_automation_rules(inter.guild.id, player, "remove")
        await self._record_compliance(
            inter.guild.id,
            "queue_remove",
            {"index": idx, "track": track_str(removed)},
        )
        await self._record_analytics(
            inter.guild.id,
            "queue_remove",
            {"index": idx, "remaining": len(player.queue)},
        )

    @app_commands.command(name="clear", description="Empty the queue. The current song keeps playing.")
    async def clear(self, inter: discord.Interaction) -> None:
        """Remove every queued track without affecting the currently playing track."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_clear"):
            return
        if not inter.guild:
            await inter.response.send_message(view=card(factory.error(t(MSG_GUILD_ONLY, lang))), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or not player.queue:
            await short_answer(inter, "The queue is already empty.")
            return

        if decision == "vote":
            await self._ask_to_sort(inter, player, "clear", t("Empty the queue", language_for(inter, public=True)), player.queue.clear)
            return

        cleared = len(player.queue)
        player.queue.clear()
        embed = factory.success(
            t("Queue emptied", lang), tn("{count} song removed.", "{count} songs removed.", cleared, lang)
        )
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:clear", details=f"{cleared} ♪")
        await self._publish_queue_state(inter.guild.id, player, "queue_clear", {"removed": cleared})
        await self._apply_automation_rules(inter.guild.id, player, "clear")
        await self._record_compliance(inter.guild.id, "queue_clear", {"removed": cleared})
        await self._record_analytics(
            inter.guild.id,
            "queue_clear",
            {"removed": cleared},
        )

    @app_commands.command(name="shuffle", description="Shuffle the songs in the queue.",
                          extras=about(topic=QUEUE, place=2, words="random mix zufall mischen"))
    async def shuffle(self, inter: discord.Interaction) -> None:
        """Shuffle the current queue order."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_shuffle"):
            return
        if not inter.guild:
            await inter.response.send_message(view=card(factory.error(t(MSG_GUILD_ONLY, lang))), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or len(player.queue) < 2:
            await short_answer(inter, "The queue needs at least 2 songs for this.")
            return

        if decision == "vote":
            label = t("Shuffle the queue", language_for(inter, public=True))
            await self._ask_to_sort(inter, player, "shuffle", label, lambda: shuffle_tracks(player.queue))
            return

        shuffle_tracks(player.queue)
        embed = factory.primary(t("Queue shuffled", lang))
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:shuffle", details=f"{len(player.queue)} ♪")
        await self._publish_queue_state(inter.guild.id, player, "queue_shuffle")
        await self._apply_automation_rules(inter.guild.id, player, "shuffle")
        await self._record_compliance(inter.guild.id, "queue_shuffle", {"size": len(player.queue)})
        await self._record_analytics(
            inter.guild.id,
            "queue_shuffle",
            {"size": len(player.queue)},
        )

    @app_commands.command(name="move", description="Move a song to another place in the queue.",
                          extras=about(topic=QUEUE, place=3, words="order sort verschieben sortieren"))
    @app_commands.describe(src="Position of the song", dest="New position")
    async def move(
        self,
        inter: discord.Interaction,
        src: app_commands.Range[int, 1, 9999],
        dest: app_commands.Range[int, 1, 9999],
    ) -> None:
        """Reorder a track within the queue."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_move"):
            return
        if not inter.guild:
            error_embed = factory.error(t(MSG_GUILD_ONLY, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or not player.queue:
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        src_idx = src - 1
        dest_idx = dest - 1
        if not (0 <= src_idx < len(player.queue) and 0 <= dest_idx < len(player.queue)):
            await short_answer(inter, MSG_NO_SUCH_POSITION)
            return

        if decision == "vote":
            wanted = player.queue[src_idx]
            label = t("Move {song} to place {place}", language_for(inter, public=True), song=track_str(wanted), place=dest)

            def move_it() -> None:
                if self._take_out(player, wanted):
                    player.queue.insert(min(dest_idx, len(player.queue)), wanted)

            await self._ask_to_sort(inter, player, "move", label, move_it)
            return

        track = player.queue.pop(src_idx)
        player.queue.insert(dest_idx, track)
        embed = factory.success(t("Moved", lang), f"`{src}` → `{dest}`")
        embed.add_field(name=t("Song", lang), value=track_str(track), inline=False)
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:move", details=f"{src}->{dest} {track.title}")
        await self._publish_queue_state(inter.guild.id, player, "queue_move", {"from": src, "to": dest})
        await self._apply_automation_rules(inter.guild.id, player, "move")
        await self._record_compliance(
            inter.guild.id,
            "queue_move",
            {"from": src, "to": dest, "track": track_str(track)},
        )
        await self._record_analytics(
            inter.guild.id,
            "queue_move",
            {"from": src, "to": dest},
        )

    @app_commands.command(name="queueinfo", description="Show how long the queue is and what comes next.")
    async def queueinfo(self, inter: discord.Interaction) -> None:
        """Return a concise summary of the queue including statistics."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or (not player.queue and not player.current):
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        total_tracks = len(player.queue)
        total_duration = sum(track.duration or 0 for track in player.queue)

        embed = factory.primary(t("Queue", lang))
        if current := visible_song(player):
            embed.add_field(name=t("Now", lang), value=track_str(current), inline=False)
            total_duration += max((current.duration or 0) - player.position, 0)
        embed.add_field(name=t("Songs", lang), value=f"`{total_tracks}`", inline=True)
        embed.add_field(name=t("Total length", lang), value=f"`{ms_to_clock(total_duration)}`", inline=True)
        repeat = t(LOOP_NAMES.get(getattr(player, "loop", 0), LOOP_NAMES[0]), lang)
        embed.add_field(name=t("Repeat", lang), value=repeat, inline=True)
        embed.add_field(name=t("Volume", lang), value=f"`{player.volume}%`", inline=True)

        upcoming = self._upcoming_block(player, lang)
        if upcoming:
            embed.add_field(name=t("Up next", lang), value=upcoming, inline=False)

        await inter.response.send_message(view=card(embed), ephemeral=True)

    def _upcoming_block(self, player: lavalink.DefaultPlayer, lang: str, limit: int = 10) -> Optional[str]:
        """Render a formatted block for the next upcoming tracks."""
        if not player.queue:
            return None
        lines = []
        for idx, track in enumerate(player.queue[:limit], start=1):
            lines.append(f"`{idx}` {track.title} — {ms_to_clock(track.duration)}")
        if len(player.queue) > limit:
            lines.append(t("… and {count} more", lang, count=len(player.queue) - limit))
        return "\n".join(lines)

    # ------------------------------------------------------------------ playlist management
    playlist = app_commands.Group(
        name="playlist",
        description="Save the queue as a playlist and load it again.",
        guild_only=True,
    )

    @playlist.command(name="save", description="Save the current queue as a playlist.",
                      extras=about(topic=QUEUE, place=5, words="save keep speichern playlist", example="friday"))
    @app_commands.describe(
        name="A short name for the playlist",
        include_current="Also save the song that is playing now",
    )
    async def playlist_save(self, inter: discord.Interaction, name: str, include_current: bool = True) -> None:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        factory = EmbedFactory(inter.guild.id, lang)
        if not await self._throttle_command(inter, "playlist_save"):
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return

        cleaned = name.strip()
        if not cleaned or len(cleaned) > 64:
            error_embed = factory.error(t(MSG_PLAYLIST_NAME, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or (not player.queue and not player.current):
            warning_embed = factory.warning(t("There are no songs to save.", lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        tracks: List[lavalink.AudioTrack] = []
        if include_current and (current := visible_song(player)):
            tracks.append(current)
        tracks.extend(player.queue)

        service = self._playlist_service()
        try:
            existing_names = await service.list_playlists(inter.guild.id)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed to list playlists while saving for guild %s: %s",
                    inter.guild.id,
                    exc,
                )
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        normalised = cleaned.lower()
        existing_lookup = {entry.lower() for entry in existing_names}
        if (
            math.isfinite(playlist_cap)
            and playlist_cap > 0
            and len(existing_names) >= int(playlist_cap)
            and normalised not in existing_lookup
        ):
            warning_embed = factory.error(self._playlist_limit_message(plan_tier, int(playlist_cap), lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        try:
            # The Control Panel shows who changed a playlist last.
            change = {"by": str(inter.user.id), "at": datetime.now(timezone.utc).isoformat(), "what": "created", "count": len(tracks), "title": ""}
            count = await service.save_playlist(inter.guild.id, cleaned, tracks, metadata={"title": cleaned, "change": change})
            if self.bot.logger:
                self.bot.logger.info(
                    "Playlist saved with %s track(s) for guild %s by user %s",
                    count,
                    inter.guild.id,
                    inter.user.id,
                )
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist save failed (guild %s, user %s): %s",
                    inter.guild.id,
                    inter.user.id,
                    exc,
                )
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        save_message = tn("{count} song saved as `{name}`.", "{count} songs saved as `{name}`.", count, lang, name=cleaned)
        embed = factory.success(t("Playlist saved", lang), save_message)
        embed.add_field(name=t("Tip", lang), value=t("`/playlist load` brings it back later.", lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._record_analytics(
            inter.guild.id,
            "playlist_save",
            {"name": cleaned, "tracks": len(tracks)},
        )

    @playlist.command(name="load", description="Add a saved playlist to the queue.",
                      extras=about(topic=QUEUE, place=6, words="load open laden playlist", example="friday"))
    @app_commands.describe(
        name="Name of the playlist",
        replace_queue="Stop the current song and empty the queue first",
    )
    async def playlist_load(self, inter: discord.Interaction, name: str, replace_queue: bool = False) -> None:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        factory = EmbedFactory(inter.guild.id, lang)
        if not await self._throttle_command(inter, "playlist_load"):
            return
        if await mode_of(self.bot, inter.guild.id, "add") in ("dj", "vote"):
            error = self._require_dj(inter, strict=True)  # a whole playlist is not put to the vote
        else:
            error = self._require_dj(inter)
        if error is not None:
            await inter.response.send_message(view=card(factory.error(error)), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or not player.is_connected:
            error_embed = factory.error(t("I need to be in a voice channel for this. Use `/connect` first.", lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        await inter.response.defer(ephemeral=True)
        progress = SlashProgress(inter, t("Loading playlist", lang))
        await progress.start(t("One moment, please …", lang))

        service = self._playlist_service()
        default_requester = inter.user.id if isinstance(inter.user, discord.User) else None
        cleaned_name = name.strip()
        try:
            tracks, metadata = await service.load_playlist(
                inter.guild.id,
                cleaned_name,
                default_requester=default_requester,
            )
            if self.bot.logger:
                self.bot.logger.info(
                    "Loaded playlist with %s track(s) for guild %s by user %s",
                    len(tracks),
                    inter.guild.id,
                    inter.user.id,
                )
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist load failed (guild %s, user %s): %s",
                    inter.guild.id,
                    inter.user.id,
                    exc,
                )
            await progress.fail(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            return

        synced_remote = False
        playlist_sync_allowed = await self._playlist_sync_enabled(inter.guild.id)
        if metadata and metadata.get("sync") and playlist_sync_allowed:
            refreshed_bundle = await self._refresh_synced_playlist(
                inter.guild,
                cleaned_name,
                metadata,
                default_requester,
            )
            if refreshed_bundle:
                tracks, metadata = refreshed_bundle
                synced_remote = True

        if not tracks:
            warning = factory.warning(t("There is no playlist called {name}.", lang, name=cleaned_name))
            return await progress.finish(warning)

        await progress.update(
            tn("Adding {count} song to the queue …", "Adding {count} songs to the queue …", len(tracks), lang)
        )
        autop_flag = player.fetch("autoplay_enabled")
        if replace_queue:
            player.queue.clear()
            if player.current:
                if autop_flag is not None:
                    player.store("autoplay_enabled", False)
                try:
                    await player.stop()
                except Exception:
                    pass
                finally:
                    if autop_flag is not None:
                        player.store("autoplay_enabled", autop_flag)

        if inter.guild:
            allowed, capacity = await self._guard_queue_capacity(
                inter.guild.id,
                len(player.queue),
                len(tracks),
            )
            if not allowed and capacity:
                await self._notify_capacity_block(inter.guild.id, capacity)
                await progress.fail(self._queue_limit_message(capacity, lang))
                return

        policy_hint: Optional[str] = None
        settings_service = self._settings_service()
        if inter.guild and settings_service:
            filtered_tracks, allowed_sources, _level = await settings_service.filter_tracks_for_guild(
                inter.guild.id,
                tracks,
            )
            if not filtered_tracks:
                await progress.finish(
                    factory.warning(t("All songs in this playlist come from sources that this server can't use.", lang))
                )
                return
            if allowed_sources and len(filtered_tracks) < len(tracks):
                removed = len(tracks) - len(filtered_tracks)
                allowed_text = ", ".join(sorted(src.replace("_", " ").title() for src in allowed_sources))
                policy_hint = tn(
                    "{count} song was left out. This server can only play songs from these sources: {sources}.",
                    "{count} songs were left out. This server can only play songs from these sources: {sources}.",
                    removed,
                    lang,
                    sources=allowed_text,
                )
            tracks = filtered_tracks

        should_start = not player.is_playing and not player.paused and not player.current and not getattr(player, "starting", False)

        for track in tracks:
            player.add(track)

        copilot = self._queue_copilot_service()
        copilot_meta: Dict[str, Any] = {}
        if copilot:
            try:
                copilot_meta = await copilot.on_tracks_added(player, tracks, guild_id=inter.guild.id)
            except Exception as exc:  # pragma: no cover - defensive
                bot_logger = getattr(self.bot, "logger", None)
                if bot_logger:
                    bot_logger.debug("Queue copilot failed: %s", exc)

        await arrange(self.bot, player)

        if should_start:
            player.store("skip_announcement", True)
            await player.play()

        summary = "\n".join(f"`{idx+1}` {track.title}" for idx, track in enumerate(tracks[:5]))
        if len(tracks) > 5:
            summary += "\n" + t("… and {count} more", lang, count=len(tracks) - 5)

        load_message = tn(
            "{count} song from `{name}` is in the queue.",
            "{count} songs from `{name}` are in the queue.",
            len(tracks),
            lang,
            name=name,
        )
        embed = factory.success(t("Playlist loaded", lang), load_message)
        embed.add_field(name=t("Songs", lang), value=summary, inline=False)
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        if synced_remote and metadata and isinstance(metadata.get("sync"), dict):
            source = metadata["sync"].get("source")
            if isinstance(source, str) and source:
                embed.add_field(name=t("Kept up to date from", lang), value=source, inline=False)
        if policy_hint:
            embed.add_field(name=t("Not everything was added", lang), value=policy_hint, inline=False)
        await progress.finish(embed)
        await self._log_dj_action(
            inter,
            "playlist:replace" if replace_queue else "playlist:load",
            details=f"{name} ({len(tracks)} ♪)",
        )
        meta: Dict[str, Any] = {"tracks": len(tracks)}
        if copilot_meta.get("actions"):
            meta["copilot"] = copilot_meta
        await self._publish_queue_state(inter.guild.id, player, "playlist_load", meta)
        await self._apply_automation_rules(inter.guild.id, player, "playlist_load")
        await self._record_compliance(
            inter.guild.id,
            "playlist_load",
            {"name": name, "tracks": len(tracks), "replace": replace_queue},
        )

    @playlist.command(name="sync", description="Link a playlist from another service. It stays up to date by itself.")
    @app_commands.describe(
        name="A short name for the playlist",
        source_url="Link to the playlist, for example on YouTube or Spotify",
    )
    async def playlist_sync(self, inter: discord.Interaction, name: str, source_url: str) -> None:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "playlist_sync"):
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        cleaned = name.strip()
        if not cleaned or len(cleaned) > 64:
            await inter.response.send_message(
                view=card(factory.error(t(MSG_PLAYLIST_NAME, lang))), ephemeral=True
            )
            return

        if not await self._playlist_sync_enabled(inter.guild.id):
            message = t(
                "Linked playlists are switched off here. "
                "With the Starter plan or higher you can switch them on in the Control Panel.",
                lang,
            )
            await inter.response.send_message(view=card(factory.error(message)), ephemeral=True)
            return

        normalised_url = source_url.strip()
        if not self._looks_like_url(normalised_url):
            await inter.response.send_message(
                view=card(factory.error(t("Please enter a link that starts with https://.", lang))), ephemeral=True
            )
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        service = self._playlist_service()
        try:
            existing_names = await service.list_playlists(inter.guild.id)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed to list playlists while syncing for guild %s: %s",
                    inter.guild.id,
                    exc,
                )
            await inter.response.send_message(
                view=card(factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))), ephemeral=True
            )
            return

        normalised = cleaned.lower()
        existing_lookup = {entry.lower() for entry in existing_names}
        if (
            math.isfinite(playlist_cap)
            and playlist_cap > 0
            and len(existing_names) >= int(playlist_cap)
            and normalised not in existing_lookup
        ):
            warning = factory.error(self._playlist_limit_message(plan_tier, int(playlist_cap), lang))
            await inter.response.send_message(view=card(warning), ephemeral=True)
            return

        await inter.response.defer(ephemeral=True)
        progress = SlashProgress(inter, t("Linking playlist", lang))
        await progress.start(t("One moment, please …", lang))
        if refused(normalised_url):
            return await progress.fail(t(LINK_REFUSED, lang))
        try:
            result = await self.bot.lavalink.get_tracks(normalised_url)
        except Exception as exc:  # pragma: no cover - network safeguard
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed fetching remote playlist for guild %s (%s): %s",
                    inter.guild.id,
                    normalised_url,
                    exc,
                )
            return await progress.fail(t("I can't open this link.", lang))

        remote_tracks = list(result.tracks or [])
        if not remote_tracks:
            return await progress.fail(t("I found no songs there. Please use the link of a playlist.", lang))

        requester_id = inter.user.id if isinstance(inter.user, discord.User) else None
        if requester_id:
            for track in remote_tracks:
                track.requester = requester_id

        metadata = {
            "sync": {
                "source": normalised_url,
                "loadType": load_kind(result),
                "lastSyncedAt": datetime.utcnow().isoformat(),
                "trackCount": len(remote_tracks),
            }
        }

        try:
            await service.save_playlist(inter.guild.id, cleaned, remote_tracks, metadata=metadata)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist sync save failed for '%s' (guild %s): %s",
                    cleaned,
                    inter.guild.id,
                    exc,
                )
            return await progress.fail(t(MSG_PLAYLISTS_UNAVAILABLE, lang))

        embed = factory.success(
            t("Playlist linked", lang),
            tn(
                "`{name}` has {count} song. Every time you load it, I fetch the latest version.",
                "`{name}` has {count} songs. Every time you load it, I fetch the latest version.",
                len(remote_tracks),
                lang,
                name=cleaned,
            ),
        )
        embed.add_field(name=t("Source", lang), value=normalised_url, inline=False)
        await progress.finish(embed)
        await self._record_compliance(
            inter.guild.id,
            "playlist_sync",
            {"name": cleaned, "source": normalised_url, "tracks": len(remote_tracks)},
        )
        await self._record_analytics(
            inter.guild.id,
            "playlist_sync",
            {"name": cleaned, "tracks": len(remote_tracks)},
        )

    @playlist.command(name="list", description="Show all saved playlists of this server.")
    async def playlist_list(self, inter: discord.Interaction):
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        _, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        service = self._playlist_service()
        try:
            names = await service.list_playlists(inter.guild.id)
            if self.bot.logger:
                self.bot.logger.info("Listed %s playlists for guild %s", len(names), inter.guild.id)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error("Failed to list playlists for guild %s: %s", inter.guild.id, exc)
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        if not names:
            warning_embed = factory.warning(t("There are no saved playlists yet.", lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        embed = factory.primary(t("Saved playlists", lang))
        embed.description = "\n".join(f"- `{name}`" for name in names)
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @playlist.command(name="delete", description="Delete a saved playlist.")
    @app_commands.describe(name="Name of the playlist")
    async def playlist_delete(self, inter: discord.Interaction, name: str):
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        factory = EmbedFactory(inter.guild.id, lang)
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        service = self._playlist_service()
        cleaned = name.strip()
        try:
            removed = await service.delete_playlist(inter.guild.id, cleaned)
            if removed and self.bot.logger:
                self.bot.logger.info(
                    "Deleted playlist '%s' for guild %s by user %s",
                    cleaned,
                    inter.guild.id,
                    inter.user.id,
                )
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist delete failed for '%s' (guild %s, user %s): %s",
                    cleaned,
                    inter.guild.id,
                    inter.user.id,
                    exc,
                )
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        if not removed:
            warning_embed = factory.warning(t("There is no playlist called {name}.", lang, name=cleaned))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        embed = factory.success(t("Playlist deleted", lang), f"`{cleaned}`")
        await inter.response.send_message(view=card(embed), ephemeral=True)


async def setup(bot) -> None:
    await bot.add_cog(QueueCommands(bot))
