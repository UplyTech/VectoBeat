"""Writing to support from Discord: a topic, the article for it, then a ticket on the website."""

from __future__ import annotations

import re
from typing import Any

import discord

from src.configs.settings import CONFIG
from src.utils.cards import card, plain
from src.utils.card_view import CardView
from src.utils.i18n import language_for, mark, t
from src.utils.legal_links import PRIVACY_URL, WEBSITE_URL
from src.utils.support_topics import TOPICS, SupportTopic

LONGEST = 3500
SENT = mark("We have it. The answer comes to you as a private message from me.")
FAILED = mark("That did not work, or five of your questions are still open. You also reach us here: {link}")


def _failed(lang: str) -> str:
    return t(FAILED, lang, link=f"{WEBSITE_URL}/support-desk")


class TopicSelect(discord.ui.Select[Any]):
    def __init__(self, lang: str) -> None:
        options = [discord.SelectOption(label=t(topic.name, lang)[:100], value=str(place)) for place, topic in enumerate(TOPICS)]
        super().__init__(placeholder=t("What is it about?", lang), options=options)

    async def callback(self, interaction: Any) -> None:
        await self.view.show(interaction, TOPICS[int(self.values[0])])


class TopicView(CardView):
    def __init__(self, lang: str) -> None:
        super().__init__(timeout=600)
        self.lang = lang
        self.add_item(TopicSelect(lang))

    async def show(self, interaction: Any, topic: SupportTopic) -> None:
        """What mostly helps, and the way to us if it does not."""
        server = interaction.guild is not None
        lines = [t(topic.hint, self.lang)] if topic.hint else []
        if topic.article:
            lines.append(t("The guide shows it step by step. If it does not help, write to us.", self.lang))
        if server:
            lines.append(t(
                "If you like, I send along how I am doing on this server: whether I am connected and playing, the volume, "
                "and how many people and songs there are. No titles and no names.", self.lang))
        embed = discord.Embed(title=t(topic.name, self.lang), description="\n\n".join(lines) or None, color=CONFIG.theme.color_primary)
        await interaction.response.edit_message(view=card(embed, WriteView(topic, self.lang, server=server)))


class WriteButton(discord.ui.Button[Any]):
    def __init__(self, topic: SupportTopic, lang: str, label: str, *, with_state: bool, first: bool) -> None:
        super().__init__(label=t(label, lang), style=discord.ButtonStyle.primary if first else discord.ButtonStyle.secondary)
        self.topic, self.lang, self.with_state = topic, lang, with_state

    async def callback(self, interaction: Any) -> None:
        await interaction.response.send_modal(TicketModal(self.topic, self.lang, with_state=self.with_state))


class WriteView(CardView):
    def __init__(self, topic: SupportTopic, lang: str, *, server: bool) -> None:
        super().__init__(timeout=600)
        if topic.article:
            self.add_item(discord.ui.Button(label=t("Open the guide", lang), url=f"{WEBSITE_URL}/guide/{topic.article}"))
        self.add_item(WriteButton(topic, lang, mark("Write to us"), with_state=False, first=True))
        if server:
            self.add_item(WriteButton(topic, lang, mark("Write and send the state along"), with_state=True, first=False))
        self.add_item(discord.ui.Button(label=t("Privacy policy", lang), url=f"{PRIVACY_URL}#kontakt"))


class _Words(discord.ui.Modal):
    """One large field."""

    def __init__(self, title: str, label: str, lang: str) -> None:
        super().__init__(title=t(title, lang)[:45])
        self.lang = lang
        self.words: discord.ui.TextInput[Any] = discord.ui.TextInput(label=t(label, lang)[:45], style=discord.TextStyle.paragraph, max_length=LONGEST)
        self.add_item(self.words)

    async def _send(self, interaction: Any, action: str, **data: Any) -> None:
        await interaction.response.defer(ephemeral=True, thinking=True)
        answer = await interaction.client.community.ask(
            action, userId=str(interaction.user.id), name=interaction.user.display_name, message=str(self.words.value), **data)
        await interaction.followup.send(view=plain(_failed(self.lang) if answer is None else t(SENT, self.lang)), ephemeral=True)


class TicketModal(_Words):
    def __init__(self, topic: SupportTopic, lang: str, *, with_state: bool) -> None:
        super().__init__(mark("Write to our support"), mark("What happens, what did you expect?"), lang)
        self.topic, self.with_state = topic, with_state

    async def on_submit(self, interaction: Any) -> None:  # type: ignore[override]
        guild = interaction.guild
        server = {"guildId": str(guild.id), "guildName": guild.name} if guild else {}
        await self._send(interaction, "ticket-open", topic=self.topic.id, withState=self.with_state, **server)


class ReplyModal(_Words):
    def __init__(self, ticket: str, lang: str) -> None:
        super().__init__(mark("Answer our support"), mark("Your message"), lang)
        self.ticket = ticket

    async def on_submit(self, interaction: Any) -> None:  # type: ignore[override]
        await self._send(interaction, "ticket-reply", ticketId=self.ticket)


class ReplyTicket(discord.ui.DynamicItem[discord.ui.Button[Any]], template=r"vb:ticket:(?P<ticket>[0-9a-f-]{36})"):
    """Below an answer. The website checks that the ticket belongs to whoever presses it."""

    def __init__(self, ticket: str, lang: str) -> None:
        self.ticket = ticket
        super().__init__(discord.ui.Button(label=t("Reply", lang), style=discord.ButtonStyle.primary, custom_id=f"vb:ticket:{ticket}"))

    @classmethod
    async def from_custom_id(cls, interaction: Any, _item: Any, match: re.Match[str], /) -> ReplyTicket:
        return cls(match["ticket"], language_for(interaction))

    async def callback(self, interaction: Any) -> None:
        await interaction.response.send_modal(ReplyModal(self.ticket, language_for(interaction)))


class AnswerView(CardView):
    def __init__(self, ticket: str, lang: str) -> None:
        super().__init__(timeout=None)
        self.add_item(ReplyTicket(ticket, lang))


class SupportButton(discord.ui.Button[Any]):
    """Leads from /help to the topics."""

    def __init__(self, lang: str, row: int) -> None:
        super().__init__(label=t("Write to our support", lang), style=discord.ButtonStyle.secondary, custom_id="vb:help:support", row=row)
        self.lang = lang

    async def callback(self, interaction: Any) -> None:
        await interaction.response.send_message(view=plain(t("Choose what it is about. Often there is an answer already.", self.lang), TopicView(self.lang)), ephemeral=True)
