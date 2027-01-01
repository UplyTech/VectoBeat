"""Slash commands for coordinating the Enterprise success pod lifecycle."""

from __future__ import annotations

from discord.ext import commands

from src.commands.success.answering import SuccessAnswering
from src.commands.success.asking import SuccessAsking
from src.commands.success.assigning import SuccessAssigning
from src.commands.success.checks import SuccessChecks
from src.commands.success.group import success
from src.commands.success.planning import SuccessPlanning
from src.utils.i18n import mark


class SuccessPodCommands(
    SuccessChecks, SuccessAsking, SuccessPlanning, SuccessAnswering, SuccessAssigning, commands.Cog,
):
    """Expose commands for Enterprise customers + staff to track success pod work."""

    help_area = mark("Requests")
    help_place = 170

    success = success

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(SuccessPodCommands(bot))
