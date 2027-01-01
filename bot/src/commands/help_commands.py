"""/help: always shows what the running bot can do, see src/utils/command_info.py."""

from __future__ import annotations

import asyncio
from typing import Any, List, Optional, cast

import discord
from discord import app_commands
from discord.ext import commands

from src.commands.help.common import MAX_OPTIONS
from src.commands.help.pages import HelpPages
from src.commands.help.searching import HelpSearch
from src.commands.help.views import HelpView
from src.utils.cards import card, plain
from src.utils.command_feed import CommandLinks
from src.utils.command_topics import about
from src.utils.i18n import language_for, mark, t


class HelpCommands(HelpSearch, HelpPages, commands.Cog):
    """The help. It reads the loaded commands again each time it is opened."""

    help_area = mark("About the bot")
    help_place = 120

    def __init__(self, bot: commands.Bot) -> None:
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)
        self.links = CommandLinks(bot.tree)

    # ------------------------------------------------------------------ the command
    @app_commands.command(name="help", description="Find the right command for what you want to do.",
                          extras=about(place=1, words="commands befehle hilfe", example="play"))
    @app_commands.describe(command="Show more about this command")
    async def help(self, interaction: discord.Interaction, command: Optional[str] = None) -> None:
        lang = language_for(interaction)
        prefix, _done = await asyncio.gather(self._chat_prefix(interaction.guild), self._refresh_links())
        if command:
            found = self._find(command, lang)
            if not found:
                near = self.search(command, lang)
                text = t("There is no command called `{command}`.", lang, command=command)
                if near:
                    text += "\n" + t("Did you mean {command}?", lang, command=self.links.show(near[0], lang))
                await interaction.response.send_message(view=plain(text), ephemeral=True)
                return
            await interaction.response.send_message(view=card(self._details(found, lang, prefix)), ephemeral=True)
            return
        entries = self.entries(interaction)
        pages = self._build_pages(entries, lang, prefix)
        await interaction.response.send_message(view=card(self._start_page(lang, prefix), HelpView(self, entries, pages, lang)), ephemeral=True)

    @help.autocomplete("command")
    async def help_autocomplete(self, interaction: discord.Interaction, current: str) -> List[app_commands.Choice[str]]:
        """Suggest by name, then by meaning, so that "louder" finds the volume."""
        entries, lang = self.entries(interaction), language_for(interaction)
        typed = current.strip().lstrip("/").lower()
        named = [entry for entry in entries if typed in entry.name or typed in entry.slash_in(lang)]
        meant = [entry for entry in self.search(typed, lang, entries) if entry not in named] if typed else []
        return [app_commands.Choice(name=entry.slash_in(lang)[:100], value=entry.slash) for entry in [*named, *meant][:MAX_OPTIONS]]


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(HelpCommands(bot))
