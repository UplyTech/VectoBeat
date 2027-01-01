"""Command instrumentation hooks for metrics export."""

from __future__ import annotations

import logging
from typing import Optional
from typing import TYPE_CHECKING

import discord
from discord import InteractionType, app_commands
from discord.ext import commands

from src.events.observability.commands import CommandNumbers

if TYPE_CHECKING:
    from src.services.metrics_service import MetricsService
    from src.services.command_analytics_service import CommandAnalyticsService
    from src.services.status_api_service import StatusAPIService

logger = logging.getLogger(__name__)

class ObservabilityEvents(CommandNumbers, commands.Cog):
    """Emit metrics for command completions and failures."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    def _metrics(self) -> Optional[MetricsService]:
        return getattr(self.bot, "metrics", None)

    def _analytics(self) -> Optional[CommandAnalyticsService]:
        return getattr(self.bot, "analytics_service", None)

    def _status_api(self) -> Optional[StatusAPIService]:
        return getattr(self.bot, "status_api", None)

    @commands.Cog.listener()
    async def on_app_command_error(
        self,
        interaction: discord.Interaction,
        command: app_commands.Command,
        error: app_commands.AppCommandError,
    ) -> None:
        metrics = self._metrics()
        if metrics:
            metrics.record_command(command.qualified_name, success=False)
        analytics = self._analytics()
        if analytics:
            payload = analytics.event_payload(
                command=command.qualified_name,
                success=False,
                duration_ms=self._duration_ms(interaction),
                guild_id=getattr(interaction.guild, "id", None),
                shard_id=getattr(interaction.guild, "shard_id", None) if interaction.guild else None,
                user_id=getattr(interaction.user, "id", None),
                metadata={"error": error.__class__.__name__},
            )
            await analytics.record(payload)
        status_api = self._status_api()
        if status_api:
            status_api.record_command_event(
                name=command.qualified_name,
                success=False,
                guild_id=getattr(interaction.guild, "id", None),
                shard_id=getattr(interaction.guild, "shard_id", None) if interaction.guild else None,
                metadata={"error": error.__class__.__name__},
            )

    @commands.Cog.listener()
    async def on_interaction(self, interaction: discord.Interaction) -> None:
        if interaction.type != InteractionType.component:
            return
        status_api = self._status_api()
        if not status_api:
            return
        data = getattr(interaction, "data", None)
        custom_id = data.get("custom_id") if isinstance(data, dict) else None
        name = custom_id or "component"
        status_api.record_command_event(
            name=name,
            success=True,
            guild_id=getattr(interaction.guild, "id", None),
            shard_id=getattr(interaction.guild, "shard_id", None) if interaction.guild else None,
            metadata={"component": True},
        )


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ObservabilityEvents(bot))
