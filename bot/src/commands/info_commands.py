"""Diagnostic slash commands used to monitor the bot at runtime."""

from __future__ import annotations

import asyncio
from typing import Any, cast

from discord.ext import commands

from src.commands.info.about import About
from src.commands.info.formatting import Formatting
from src.commands.info.measuring import Measuring
from src.commands.info.music_server import MusicServer
from src.commands.info.permissions import Permissions
from src.commands.info.ping import Ping
from src.commands.info.server import Server
from src.commands.info.status import Status
from src.commands.info.status_lines import StatusLines
from src.utils.i18n import mark


class InfoCommands(Measuring, Formatting, Ping, Status, StatusLines, About, Server, MusicServer, Permissions, commands.Cog):
    """Diagnostic commands for VectoBeat."""

    help_area = mark("About the bot")
    help_place = 120

    def __init__(self, bot: commands.Bot):
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)
        self._status_lock = asyncio.Lock()


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(InfoCommands(bot))
