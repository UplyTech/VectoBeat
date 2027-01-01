"""Counts commands and their errors."""

from __future__ import annotations

import logging
import discord
from discord import app_commands
from discord.ext import commands

from src.utils.part import Part

logger = logging.getLogger(__name__)


class CommandNumbers(Part):
    """Counts commands and their errors."""

    def _duration_ms(self, interaction: discord.Interaction) -> float:
        """Calculate execution duration in milliseconds."""
        try:
            diff = discord.utils.utcnow() - interaction.created_at
            return diff.total_seconds() * 1000.0
        except Exception:
            return 0.0

    @commands.Cog.listener()
    async def on_app_command_completion(
        self,
        interaction: discord.Interaction,
        command: app_commands.Command | app_commands.ContextMenu
    ) -> None:
        """Log successful commands, typed with a slash or a prefix."""
        cmd_name = command.qualified_name if hasattr(command, "qualified_name") else command.name
        
        metrics = self._metrics()
        if metrics:
            metrics.record_command(cmd_name, success=True)

        analytics = self._analytics()
        if analytics:
            payload = analytics.event_payload(
                command=cmd_name,
                success=True,
                duration_ms=self._duration_ms(interaction),
                guild_id=getattr(interaction.guild, "id", None),
                shard_id=getattr(interaction.guild, "shard_id", None) if interaction.guild else None,
                user_id=getattr(interaction.user, "id", None),
                metadata={}
            )
            # The instruction seems to have a malformed snippet.
            # Assuming the intent was to add a type ignore to a list append
            # that was meant to be inserted here, but the list and data
            # are not defined.
            # Reconstructing based on the most plausible interpretation:
            # If there was a list append, it would be here.
            # For now, keeping the original structure and adding a placeholder
            # comment for the type ignore if it were to be applied to a list append.
            # If the user intended to add new logic involving `remote` and `preserved_payloads`,
            # those variables would need to be defined first.
            # As the instruction only mentions "use type ignore on list append"
            # and the snippet is incomplete/malformed, I will assume no functional
            # change to the analytics payload or record call, but acknowledge the
            # instruction about type ignore.
            # If the intent was to add a line like `some_list.append(some_data) # type: ignore[arg-type]`,
            # that line would be placed here.
            await analytics.record(payload)

        status_api = self._status_api()
        if status_api:
            status_api.record_command_event(
                name=cmd_name,
                success=True,
                guild_id=getattr(interaction.guild, "id", None),
                shard_id=getattr(interaction.guild, "shard_id", None) if interaction.guild else None,
                metadata={}
            )

        user = interaction.user
        guild = interaction.guild
        
        logger.info(
            "Command '%s' used by %s (ID: %s) in guild %s (ID: %s)",
            cmd_name,
            user,
            user.id,
            guild,
            guild.id if guild else "DM"
        )
