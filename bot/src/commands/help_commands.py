"""/help: always shows what the running bot can do, see src/utils/command_info.py."""

from __future__ import annotations

import asyncio
import logging
import re
from itertools import groupby
from typing import Any, List, Optional, Sequence, Tuple, cast

import discord
from discord import app_commands
from discord.ext import commands

from src.configs.settings import CONFIG
from src.utils.command_info import (
    CommandInfo,
    CommandLinks,
    Parameter,
    Topic,
    about,
    all_commands,
    usable,
)
from src.utils import command_names
from src.utils.cards import card, CardView, plain
from src.utils.i18n import ENGLISH, language_for, mark, names_of, t, tn
from src.utils.legal_links import WEBSITE_URL, add_legal_buttons, legal_footer
from src.utils.permissions import permission_label
from src.utils.prefix import PREFIX_COMMANDS, chat_names, description
from src.views.support_view import SupportButton

logger = logging.getLogger("VectoBeat.Help")

GUIDE_URL = f"{WEBSITE_URL}/guide"
# Discord wants an answer within three seconds.
LOOKUP_SECONDS = 1.0
# A message holds 4000 characters, with title and footer.
MAX_PAGE = 3500
# A menu holds 25 entries, a row five buttons.
MAX_OPTIONS = 25
MAX_BUTTONS = 5
RESULTS = 5
FILLERS = frozenset("the this that and for with how what can want make machen will ich die der das den ein eine einen wie kann mit und mein meine meinen als bitte".split())


def _words(text: str) -> List[str]:
    return [word for word in re.findall(r"\w+", text.lower()) if len(word) > 2 and word not in FILLERS]


def _alike(first: str, second: str) -> bool:
    """Return whether two words are the same, or one begins with the other as in "song" and "songs"."""
    short, long = sorted((first, second), key=len)
    return short == long or (len(short) >= 4 and long.startswith(short))


def permission_names(names: Sequence[str], lang: str) -> str:
    return ", ".join(permission_label(name, lang) for name in names)


class HelpView(CardView):
    """A button for each topic, the areas, a search and links."""

    def __init__(self, cog: HelpCommands, entries: Sequence[CommandInfo], pages: Sequence[discord.Embed], lang: str) -> None:
        super().__init__(timeout=180)
        self.cog, self.entries, self.pages, self.lang = cog, list(entries), list(pages), lang
        topics = sorted({entry.topic for entry in entries if entry.topic}, key=lambda topic: topic.place)
        for topic in topics[:MAX_BUTTONS]:
            self.add_item(TopicButton(topic, lang))
        if self.pages:
            self.add_item(AreaSelect(self.pages[:MAX_OPTIONS], 0, lang, row=1))
        if len(self.pages) > MAX_OPTIONS:
            self.add_item(AreaSelect(self.pages[MAX_OPTIONS:2 * MAX_OPTIONS], MAX_OPTIONS, lang, row=2))
        last = 2 if len(self.pages) <= MAX_OPTIONS else 3
        self.add_item(SearchButton(lang, last))
        self.add_item(discord.ui.Button(label=t("Guide with pictures", lang), emoji="📖", url=GUIDE_URL, row=last))
        # Privacy policy, imprint and terms for users without a panel account (review M10).
        add_legal_buttons(self, lang, row=last)
        self.add_item(SupportButton(lang, last + 1))


class TopicButton(discord.ui.Button[HelpView]):
    def __init__(self, topic: Topic, lang: str) -> None:
        super().__init__(label=t(topic.name, lang), emoji=topic.emoji, style=discord.ButtonStyle.primary, row=0)
        self.topic = topic

    async def callback(self, interaction: discord.Interaction) -> None:
        assert self.view is not None
        found = sorted((entry for entry in self.view.entries if entry.topic == self.topic), key=lambda entry: entry.place)
        embed = self.view.cog.results_page(str(self.label), found, self.view.lang)
        await interaction.response.edit_message(view=card(embed, self.view))


class AreaSelect(discord.ui.Select[HelpView]):
    def __init__(self, pages: Sequence[discord.Embed], first: int, lang: str, row: int) -> None:
        options = [discord.SelectOption(label=str(page.title)[:100], value=str(first + place)) for place, page in enumerate(pages)]
        super().__init__(placeholder=t("Choose a topic", lang), options=options, row=row)

    async def callback(self, interaction: discord.Interaction) -> None:
        assert self.view is not None
        await interaction.response.edit_message(view=card(self.view.pages[int(self.values[0])], self.view))


class SearchButton(discord.ui.Button[HelpView]):
    def __init__(self, lang: str, row: int) -> None:
        super().__init__(label=t("Search", lang), emoji="🔎", style=discord.ButtonStyle.secondary, custom_id="vb:help:search", row=row)

    async def callback(self, interaction: discord.Interaction) -> None:
        assert self.view is not None
        await interaction.response.send_modal(SearchModal(self.view))


class SearchModal(discord.ui.Modal):
    def __init__(self, view: HelpView) -> None:
        super().__init__(title=t("What do you want to do?", view.lang))
        self.page = view
        self.wish: discord.ui.TextInput[Any] = discord.ui.TextInput(
            label=t("In your own words", view.lang), placeholder=t("For example: make it louder", view.lang), max_length=100)
        self.add_item(self.wish)

    async def on_submit(self, interaction: discord.Interaction) -> None:  # type: ignore[override]
        cog, lang = self.page.cog, self.page.lang
        wish = str(self.wish.value)
        embed = cog.results_page(discord.utils.escape_markdown(wish), cog.search(wish, lang, self.page.entries), lang)
        await interaction.response.edit_message(view=card(embed, self.page))


class HelpCommands(commands.Cog):
    """The help. It reads the loaded commands again each time it is opened."""

    help_area = mark("About the bot")
    help_place = 120

    def __init__(self, bot: commands.Bot) -> None:
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)
        self.links = CommandLinks(bot.tree)

    # ------------------------------------------------------------------ what there is
    def entries(self, interaction: Optional[Any] = None) -> List[CommandInfo]:
        """Return every command, or only those the person can use at this place."""
        found = all_commands(self.bot.tree)
        if interaction is None:
            return [entry for entry in found if not entry.staff]
        return usable(found, getattr(interaction, "permissions", None), bool(interaction.guild))

    def search(self, wish: str, lang: Optional[str], entries: Optional[Sequence[CommandInfo]] = None) -> List[CommandInfo]:
        """Return the commands that fit a wish in plain words, the best one first."""
        words, language = _words(wish), lang or ENGLISH
        found = []
        for entry in self.entries() if entries is None else entries:
            inside = " ".join(part for parameter in entry.parameters for part in (t(parameter.text, language) if parameter.text else "", *parameter.choices))
            parts = ((5, _words(entry.words)), (4, _words(f"{entry.name} {entry.slash_in(language)}")), (2, _words(t(entry.text, language))), (1, _words(f"{t(entry.area, language)} {inside}")))
            points = sum(max((weight for weight, terms in parts if any(_alike(word, term) for term in terms)), default=0) for word in words)
            if points:
                found.append((points, entry))
        return [entry for _points, entry in sorted(found, key=lambda pair: -pair[0])[:RESULTS]]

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

    # ------------------------------------------------------------------ one command
    def _find(self, wanted: str, lang: str) -> Optional[CommandInfo]:
        """Find a command by its name in English or the language, a chat name such as ``np``, or the end of its name."""
        name = command_names.english_path(wanted, names_of(lang)) or " ".join(wanted.strip().lstrip("/").lower().split())
        entries = self.entries()
        tests: Tuple[Any, ...] = (lambda entry: entry.name == name, lambda entry: name in entry.chat_names, lambda entry: entry.name.endswith(f" {name}"))
        return next((entry for test in tests for entry in entries if test(entry)), None) if name else None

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
