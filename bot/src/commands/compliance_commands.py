"""Compliance export commands with scoped permissions."""

from __future__ import annotations

from typing import cast
from typing import TYPE_CHECKING

from discord.ext import commands

from src.commands.compliance.export import ComplianceExport
from src.commands.compliance.group import compliance
from src.utils.i18n import mark

if TYPE_CHECKING:
    from src.main import VectoBeat


class ComplianceCommands(ComplianceExport, commands.Cog):
    """Expose compliance-friendly exports for privileged staff."""

    help_area = mark("Activity log")
    help_place = 150

    compliance = compliance

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = cast("VectoBeat", bot)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ComplianceCommands(bot))
