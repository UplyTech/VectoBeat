"""Gives commands short ways to the services of the bot."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Dict, Optional

from src.services.server_settings.states import QueueCapacity
from src.utils.part import Part

if TYPE_CHECKING:
    from src.services.queue_copilot_service import QueueCopilotService
    from src.services.dj_permission_service import DJPermissionManager
    from src.services.queue_telemetry_service import QueueTelemetryService
    from src.services.profile_service import GuildProfileManager
    from src.services.queue_sync_service import QueueSyncService
    from src.services.shard_supervisor import ShardSupervisor
    from src.services.alert_service import AlertService
    from src.services.server_settings_service import ServerSettingsService
    from src.services.automation_audit_service import AutomationAuditService
    from src.services.command_throttle_service import CommandThrottleService
    from src.services.analytics_export_service import AnalyticsExportService


class Services(Part):
    """Gives commands short ways to the services of the bot."""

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

    def _dj_manager(self) -> Optional[DJPermissionManager]:
        return getattr(self.bot, "dj_permissions", None)

    def _session(self) -> Any:
        """Return the service for the player message and everything around a session, see session_service.py."""
        return getattr(self.bot, "session", None)
