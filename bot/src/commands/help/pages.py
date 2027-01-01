"""Builds the pages of the help."""

from __future__ import annotations

import asyncio
from itertools import groupby
from typing import List, Optional, Sequence

import discord

from src.commands.help.common import LOOKUP_SECONDS, MAX_PAGE, logger
from src.commands.help.searching import permission_names
from src.configs.settings import CONFIG
from src.utils.command_info import CommandInfo, Parameter
from src.utils.i18n import names_of, t, tn
from src.utils.legal_links import legal_footer
from src.utils.part import Part
from src.utils.prefix_names import PREFIX_COMMANDS
from src.utils.prefix import chat_names, description


class HelpPages(Part):
    """Builds the pages of the help."""

    # ------------------------------------------------------------------ pages
    def _line(self, entry: CommandInfo, lang: str) -> str:
        return f"{self.links.show(entry, lang)}\n{t(entry.text, lang)}"

    def results_page(self, title: str, entries: Sequence[CommandInfo], lang: str) -> discord.Embed:
        """Show a few commands."""
        text = "\n\n".join(self._line(entry, lang) for entry in entries)
        embed = discord.Embed(title=title[:256], color=CONFIG.theme.color_primary,
                              description=text or t("I found nothing for that. Try another word, or choose a topic below.", lang))
        embed.set_footer(text=legal_footer(lang))
        return embed

    def _start_page(self, lang: str, prefix: Optional[str]) -> discord.Embed:
        text = t("Join a voice channel and type `/play` with the name of a song. The buttons show you the rest.", lang)
        if prefix:
            text += " " + t("Music also works as a chat message, for example `{prefix}play`.", lang, prefix=prefix)
        embed = discord.Embed(title=t("What do you want to do?", lang), description=text, color=CONFIG.theme.color_primary)
        embed.set_footer(text=legal_footer(lang))
        return embed

    async def _chat_prefix(self, guild: Optional[discord.Guild]) -> Optional[str]:
        """Return the prefix for commands as a chat message, or None if they do not work here."""
        if not guild or not self.bot.intents.message_content:
            return None
        try:
            return await asyncio.wait_for(self.bot.server_settings.command_prefix(guild.id), LOOKUP_SECONDS)
        except Exception:
            return None

    async def _refresh_links(self) -> None:
        """Without the numbers from Discord the names are shown as text."""
        try:
            await asyncio.wait_for(self.links.refresh(), LOOKUP_SECONDS)
        except Exception as exc:
            logger.debug("Command links not available: %s", exc)

    def _prefix_page(self, prefix: str, lang: str) -> discord.Embed:
        """List the commands that also work as a chat message, with their short forms."""
        embed = discord.Embed(title=t("As a chat message", lang), color=CONFIG.theme.color_primary)
        intro = t("Write them like any other message. You can also mention me instead of `{prefix}`.", lang, prefix=prefix)
        lines, count = [intro], 0
        for name in PREFIX_COMMANDS:
            said = description(self.bot.tree, name)
            if not said:  # the command behind it is not loaded
                continue
            count += 1
            lines.append(f"**{discord.utils.escape_markdown(', '.join(f'{prefix}{entry}' for entry in chat_names(name, lang)))}**\n{t(said, lang)}")
        embed.description = "\n\n".join(lines)[:4096]
        embed.set_footer(text=tn("{count} command", "{count} commands", count, lang))
        return embed

    def _build_pages(self, entries: Sequence[CommandInfo], lang: str, prefix: Optional[str] = None) -> List[discord.Embed]:
        """One page for each area, more if it is long."""
        pages: List[discord.Embed] = []
        for (_place, area), group in groupby(entries, key=lambda entry: (entry.area_place, entry.area)):
            members = list(group)
            texts = [""]
            for entry in members:
                line = self._line(entry, lang)
                if len(texts[-1]) + len(line) > MAX_PAGE:
                    texts.append("")
                texts[-1] += ("\n\n" if texts[-1] else "") + line
            count = tn("{count} command", "{count} commands", len(members), lang)
            for number, text in enumerate(texts, 1):
                title = t(area, lang) + (f" ({number})" if len(texts) > 1 else "")
                embed = discord.Embed(title=title, description=text, color=CONFIG.theme.color_primary)
                embed.set_footer(text=f"{count} · {legal_footer(lang)}")
                pages.append(embed)
        if prefix:
            pages.append(self._prefix_page(prefix, lang))
        return pages

    @staticmethod
    def _parameter_line(parameter: Parameter, lang: str) -> str:
        details = [] if parameter.required else [t("optional", lang)]
        if parameter.choices:
            details.append(", ".join(t(choice, lang) for choice in parameter.choices))
        elif parameter.lowest is not None and parameter.highest is not None:
            details.append(t("{lowest} to {highest}", lang, lowest=f"{parameter.lowest:g}", highest=f"{parameter.highest:g}"))
        text = t(parameter.text, lang) if parameter.text else ""
        return f"`{names_of(lang).get(f'{parameter.name}:', parameter.name)}`" + (f" – {text}" if text else "") + (f" ({'; '.join(details)})" if details else "")

    def _details(self, entry: CommandInfo, lang: str, prefix: Optional[str]) -> discord.Embed:
        embed = discord.Embed(title=entry.usage_in(lang)[:256], description=self._line(entry, lang), color=CONFIG.theme.color_primary)
        lines = [self._parameter_line(parameter, lang) for parameter in entry.parameters]
        embed.add_field(name=t("You can add", lang), value="\n".join(lines)[:1024] or t("Nothing, just send the command.", lang), inline=False)
        if entry.example:
            embed.add_field(name=t("Example", lang), value=f"`{entry.slash_in(lang)} {t(entry.example, lang)}`", inline=False)
        if prefix and entry.chat_names:
            embed.add_field(name=t("As a chat message", lang), value=", ".join(f"`{prefix}{name}`" for name in chat_names(entry.chat_names[0], lang)), inline=False)
        if entry.needs:
            embed.add_field(name=t("You need", lang), value=permission_names(entry.needs, lang), inline=False)
        embed.add_field(name=t("Topic", lang), value=t(entry.area, lang), inline=False)
        embed.set_footer(text=legal_footer(lang))
        return embed
