"""Ends everything in order."""

import asyncio
from typing import Awaitable, Callable, Union

from src.utils.part import Part


class Closing(Part):
    """Ends everything in order."""

    def add_cleanup_task(self, task: Union[Callable[[], Awaitable[None]], Awaitable[None]]) -> None:
        """Register an async callable that should run before the bot shuts down."""
        self._cleanup_tasks.append(task)

    async def close(self):
        """Run registered cleanup tasks and gracefully stop Lavalink."""
        if self._panel_parity_task:
            self._panel_parity_task.cancel()
            try:
                await self._panel_parity_task
            except asyncio.CancelledError:
                pass
            self._panel_parity_task = None
        if hasattr(self, "extras"):
            await self.extras.close()
        if hasattr(self, "comeback"):  # before anything else, the songs are still playing now
            await self.comeback.close()
        for task in self._cleanup_tasks:
            try:
                if callable(task):
                    await task()
                else:
                    await task
            except Exception as e:
                if self.logger:
                    self.logger.error("Error during cleanup: %s", e)

        if hasattr(self, "licensing"):
            await self.licensing.close()
        if hasattr(self, "managed_settings"):
            await self.managed_settings.close()
        if hasattr(self, "translations"):
            await self.translations.close()
        if hasattr(self, "watch"):
            await self.watch.close()
        if hasattr(self, "owner_note"):
            await self.owner_note.close()
        if hasattr(self, "community"):
            await self.community.close()
        if hasattr(self, "connections"):
            await self.connections.close()
        if hasattr(self, "troubles"):
            self.troubles.close()
        if hasattr(self, "session"):
            await self.session.close()
        if hasattr(self, "radio"):
            await self.radio.close()
        if hasattr(self, "karaoke"):
            self.karaoke.close()

        if hasattr(self, "lavalink_manager"):
            await self.lavalink_manager.close()

        if hasattr(self, "profile_manager"):
            await self.profile_manager.save()

        if hasattr(self, "panel"):
            await self.panel.close()

        if hasattr(self, "records"):
            await self.records.close()
        if hasattr(self, "playlist_service"):
            await self.playlist_service.close()

        if hasattr(self, "autoplay_service"):
            await self.autoplay_service.close()

        if hasattr(self, "lyrics_service"):
            await self.lyrics_service.close()

        if hasattr(self, "shard_supervisor"):
            await self.shard_supervisor.close()

        if hasattr(self, "metrics_service"):
            await self.metrics_service.close()
        if hasattr(self, "latency_monitor"):
            await self.latency_monitor.close()

        if hasattr(self, "chaos_service"):
            await self.chaos_service.close()

        if hasattr(self, "scaling_service"):
            await self.scaling_service.close()

        if hasattr(self, "analytics_service"):
            await self.analytics_service.close()

        if hasattr(self, "queue_telemetry"):
            await self.queue_telemetry.close()
        if hasattr(self, "alerts"):
            await self.alerts.close()
        if hasattr(self, "analytics_export"):
            await self.analytics_export.close()
        if hasattr(self, "queue_sync"):
            await self.queue_sync.close()
        if hasattr(self, "automation_audit"):
            await self.automation_audit.close()
        if hasattr(self, "success_pod"):
            await self.success_pod.close()
        if hasattr(self, "concierge"):
            await self.concierge.close()
        if hasattr(self, "regional_routing"):
            await self.regional_routing.close()
        if hasattr(self, "scale_contacts"):
            await self.scale_contacts.close()
        if hasattr(self, "federation_service"):
            await self.federation_service.close()
        if hasattr(self, "predictive_health"):
            await self.predictive_health.close()
        if hasattr(self, "bot_list"):
            await self.bot_list.close()

        if hasattr(self, "status_api"):
            await self.status_api.close()
        if hasattr(self, "server_settings"):
            await self.server_settings.close()

        if hasattr(self, "search_cache"):
            self.search_cache = None

        for vc in list(self.voice_clients):
            try:
                await vc.disconnect(force=True)
            except Exception as e:
                if self.logger:
                    self.logger.error("Error disconnecting voice client: %s", e)

        await super().close()
