"""Tells the services of the bot what happens in the music."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Dict, Optional

from src.services.lavalink.player import VectoPlayer
from src.utils.part import Part

if TYPE_CHECKING:
    from src.services.queue_telemetry_service import QueueTelemetryService
    from src.services.queue_sync_service import QueueSyncService
    from src.services.alert_service import AlertService
    from src.services.analytics_export_service import AnalyticsExportService


class MusicReporting(Part):
    """Tells the services of the bot what happens in the music."""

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
