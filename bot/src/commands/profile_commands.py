"""Slash commands for managing per-guild playback profiles."""

from __future__ import annotations

from typing import Any, cast

from discord.ext import commands

from src.commands.profile.checks import ProfileChecks
from src.commands.profile.group import profile
from src.commands.profile.showing import ProfileShowing
from src.commands.profile.sound import ProfileSound
from src.utils.i18n import mark


class ProfileCommands(ProfileChecks, ProfileSound, ProfileShowing, commands.Cog):
    """Expose guild-level configuration toggles for playback behaviour."""

    help_area = mark("Music on this server")
    help_place = 90

    profile = profile

    def __init__(self, bot: commands.Bot):
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)


async def setup(bot: commands.Bot):
    await bot.add_cog(ProfileCommands(bot))
