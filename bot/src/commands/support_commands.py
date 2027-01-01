"""/ticket: write to our support without leaving Discord."""

from __future__ import annotations

from typing import Any

import discord
from discord import app_commands
from discord.ext import commands

from src.utils.cards import plain
from src.utils.command_topics import about
from src.utils.i18n import language_for, mark, t
from src.views.support_view import TopicView


class SupportCommands(commands.Cog):
    help_area = mark("About the bot")
    help_place = 120

    def __init__(self, bot: Any) -> None:
        self.bot = bot

    @app_commands.command(name="ticket", description="Write to our support team. The answer comes as a private message.",
                          extras=about(place=2, words="support contact problem error bug kontakt fehler melden frage hilfe"))
    async def ticket(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        await inter.response.send_message(view=plain(t("Choose what it is about. Often there is an answer already.", lang), TopicView(lang)), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(SupportCommands(bot))
