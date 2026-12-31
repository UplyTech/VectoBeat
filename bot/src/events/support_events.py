"""Buttons below answers of our support, and servers that come and go as numbers for the team."""

from __future__ import annotations

from typing import Any

import discord
from discord.ext import commands

from src.views.support_view import ReplyTicket


class SupportEvents(commands.Cog):
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    async def cog_load(self) -> None:
        self.bot.add_dynamic_items(ReplyTicket)

    # Only that it happened. Which server it was does not leave the bot.
    @commands.Cog.listener()
    async def on_guild_join(self, _guild: discord.Guild) -> None:
        await self.bot.community.ask("server-came")

    @commands.Cog.listener()
    async def on_guild_remove(self, _guild: discord.Guild) -> None:
        await self.bot.community.ask("server-left")


async def setup(bot: Any) -> None:
    await bot.add_cog(SupportEvents(bot))
