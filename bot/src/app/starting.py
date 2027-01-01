"""Starts all services."""

import logging
from pathlib import Path
from typing import List

from src.configs.settings import CONFIG, VERSION
from src.services.health_service import HealthState
from src.utils.embeds import set_branding_resolver
from src.utils.error_report import start_error_reports
from src.utils.command_translator import CommandTranslator
from src.utils.i18n import learn_commands
from src.utils.logger import setup_logging
from src.utils.part import Part
from src.utils.plan_capabilities import load_plan_capabilities_async


def extension_names() -> List[str]:
    """Every file with commands or events. Their folders hold the parts and are loaded by them."""
    source = Path(__file__).resolve().parents[1]
    return [f"src.{kind}.{file.stem}" for kind in ("events", "commands") for file in sorted((source / kind).glob("*.py")) if not file.stem.startswith("__")]


class Starting(Part):
    """Starts all services."""

    async def setup_hook(self):
        """Configure logging, initialise Lavalink and load extensions."""
        setup_logging()

        self.logger = logging.getLogger("VectoBeat")
        self.logger.info("Initializing VectoBeat v%s...", VERSION)
        start_error_reports(VERSION)
        if not self.intents.message_content:
            self.logger.warning(
                "Only slash commands work: BOT_MESSAGE_CONTENT is off, or the Message Content Intent "
                "is not allowed in the Discord Developer Portal."
            )

        await self.licensing.start()
        # Before anything reads from Redis.
        try:
            await self.playlist_service._redis.prepare()
        except Exception as exc:
            self.logger.warning("Redis is not reachable: %s", type(exc).__name__)
        await self.records.start()

        # Without this, the language and the other settings of a server are lost on a restart.
        await self.profile_manager.start()
        await self.tree.set_translator(CommandTranslator())

        await self.lavalink_manager.connect()
        self.lavalink.rescue = self.troubles.rescue
        self.lavalink.elsewhere, self.lavalink.left_out = self.troubles.elsewhere, self.troubles.left_out
        self.playlist_service.logger = self.logger
        try:
            await self.playlist_service.ping()
        except Exception:
            if self.logger:
                self.logger.warning("Redis playlist backend is unreachable; playlist commands may fail.")
        self.autoplay_service.logger = self.logger
        try:
            await self.autoplay_service.ping()
        except Exception:
            if self.logger:
                self.logger.warning("Redis autoplay backend is unreachable; autoplay recommendations may fail.")
        self.lyrics_service.logger = logging.getLogger("VectoBeat.Lyrics")
        await self.shard_supervisor.start()
        await self.metrics_service.start()
        await self.chaos_service.start()
        await self.scaling_service.start()
        await self.analytics_service.start()
        await self.server_settings.start()
        await self.regional_routing.start()
        await self.automation_audit.start()
        await self.success_pod.start()
        await self.concierge.start()
        await self.federation_service.start()
        await self.scale_contacts.start()
        await self.predictive_health.start()
        set_branding_resolver(self.server_settings.branding_snapshot)
        await self.alerts.start()
        await self.analytics_export.start()
        await self.queue_telemetry.start()
        await self.queue_sync.start()
        await self.status_api.start()
        await self.panel.start()
        await self.bot_list.start()
        await self.community.start()
        await self.translations.start()
        await self.watch.start()
        await self.managed_settings.start()
        await self.connections.start()
        await self.comeback.start()
        await self.owner_note.start()
        await self.dj_permissions.start()
        # search_cache is synchronous; no start required
        await self.latency_monitor.start()
        await HealthState.load_async()
        await load_plan_capabilities_async()

        if self._panel_parity_task:
            self._panel_parity_task.cancel()
        self._panel_parity_task = self.loop.create_task(self._validate_panel_parity_on_startup())

        for name in extension_names():
            await self.load_extension(name)
            self.logger.info("Loaded extension: %s", name)

        await self.extras.start()

        learn_commands(self.tree)
        if CONFIG.bot.sync_commands_on_start:
            await self.translations.first(5.0)
            await self._sync_application_commands()
