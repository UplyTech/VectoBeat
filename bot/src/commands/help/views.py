"""The buttons, lists and the search window of the help."""

from __future__ import annotations

from typing import Any, Sequence
from typing import TYPE_CHECKING

import discord

from src.commands.help.common import GUIDE_URL, MAX_BUTTONS, MAX_OPTIONS
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.command_info import CommandInfo
from src.utils.command_topics import Topic
from src.utils.i18n import t
from src.utils.legal_links import add_legal_buttons
from src.views.support_view import SupportButton

if TYPE_CHECKING:
    from src.commands.help_commands import HelpCommands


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
