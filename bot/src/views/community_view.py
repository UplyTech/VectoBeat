"""Buttons of the community on Discord. What they do is in their IDs, so they work after a restart."""

from __future__ import annotations

import re
from typing import Any

import discord

from src.utils.card_view import CardView
from src.utils.cards import kept, plain
from src.utils.i18n import language_for, mark, t
from src.utils.legal_links import PRIVACY_URL, WEBSITE_URL

CHOICES = {
    "name": (mark("With my name"), mark("From now on your answers appear in the forum with your name.")),
    "anonymous": (mark("Without my name"), mark("Your answers appear in the forum without your name. Your name is also gone from earlier ones.")),
    "none": (mark("Not in the forum"), mark("New answers from you stay here on Discord. Earlier ones no longer carry your name.")),
}
FAILED = mark("That did not work. Please try again later.")


class ForumChoice(discord.ui.DynamicItem[discord.ui.Button[Any]], template=r"vb:forum:(?P<choice>name|anonymous|none)"):
    """What happens with the own answers from the threads of the forum."""

    def __init__(self, choice: str, lang: str) -> None:
        self.choice = choice
        super().__init__(discord.ui.Button(label=t(CHOICES[choice][0], lang), style=discord.ButtonStyle.secondary, custom_id=f"vb:forum:{choice}"))

    @classmethod
    async def from_custom_id(cls, interaction: Any, _item: Any, match: re.Match[str], /) -> ForumChoice:
        return cls(match["choice"], language_for(interaction))

    async def callback(self, interaction: Any) -> None:
        lang = language_for(interaction)
        await interaction.response.defer(ephemeral=True, thinking=True)
        saved = await interaction.client.community.ask("choice", userId=str(interaction.user.id), replies=self.choice)
        text = t(CHOICES[self.choice][1] if saved is not None else FAILED, lang)
        await interaction.followup.send(view=plain(text), ephemeral=True)


class ForumChoiceView(CardView):
    def __init__(self, lang: str) -> None:
        super().__init__(timeout=None)
        for choice in CHOICES:
            self.add_item(ForumChoice(choice, lang))
        self.add_item(discord.ui.Button(label=t("Privacy policy", lang), url=f"{PRIVACY_URL}#forum"))


class IdeaVote(discord.ui.DynamicItem[discord.ui.Button[Any]], template=r"vb:idea:(?P<idea>[0-9a-f-]{36})"):
    """One vote per person. A second press takes it back."""

    def __init__(self, idea: str, votes: int, lang: str) -> None:
        self.idea = idea
        super().__init__(discord.ui.Button(label=t("I want that ({count})", lang, count=votes), style=discord.ButtonStyle.primary, custom_id=f"vb:idea:{idea}"))

    @classmethod
    async def from_custom_id(cls, interaction: Any, _item: Any, match: re.Match[str], /) -> IdeaVote:
        return cls(match["idea"], 0, language_for(interaction, public=True))

    async def callback(self, interaction: Any) -> None:
        await interaction.response.defer()
        answer = await interaction.client.community.ask("vote", userId=str(interaction.user.id), ideaId=self.idea)
        lang = language_for(interaction)
        if answer is None:
            await interaction.followup.send(view=plain(t(FAILED, lang)), ephemeral=True)
            return
        view = IdeaView(self.idea, int(answer.get("votes") or 0), language_for(interaction, public=True))
        # The message may be from before Components V2, then its embed has to go.
        await interaction.edit_original_response(view=kept(interaction.message, view), content=None, embeds=[])
        text = t("Your vote counts.", lang) if answer.get("voted") else t("Your vote is taken back.", lang)
        await interaction.followup.send(view=plain(text), ephemeral=True)


class IdeaView(CardView):
    def __init__(self, idea: str, votes: int, lang: str) -> None:
        super().__init__(timeout=None)
        self.add_item(IdeaVote(idea, votes, lang))
        self.add_item(discord.ui.Button(label=t("All ideas", lang), url=f"{WEBSITE_URL}/ideas"))


class NoMoreAchievements(discord.ui.DynamicItem[discord.ui.Button[Any]], template=r"vb:achievements:off"):
    """Below a private message: this person wants no more of them, whatever a server has set."""

    def __init__(self, lang: str) -> None:
        super().__init__(discord.ui.Button(label=t("No more messages like this", lang), style=discord.ButtonStyle.secondary, custom_id="vb:achievements:off"))

    @classmethod
    async def from_custom_id(cls, interaction: Any, _item: Any, _match: re.Match[str], /) -> NoMoreAchievements:
        return cls(language_for(interaction))

    async def callback(self, interaction: Any) -> None:
        lang = language_for(interaction)
        await interaction.response.defer(ephemeral=True, thinking=True)
        saved = await interaction.client.community.ask("choice", userId=str(interaction.user.id), achievementMessages=False)
        text = t("Fine, I'll keep quiet about it. You find everything on the website.", lang) if saved is not None else t(FAILED, lang)
        await interaction.followup.send(view=plain(text), ephemeral=True)


class AchievementView(CardView):
    def __init__(self, lang: str, *, may_stop: bool) -> None:
        super().__init__(timeout=None)
        self.add_item(discord.ui.Button(label=t("All achievements", lang), url=f"{WEBSITE_URL}/achievements"))
        if may_stop:
            self.add_item(NoMoreAchievements(lang))
