"""The buttons below the question whether the bot should play. Their IDs say everything, so they work after a restart."""

from __future__ import annotations

import re
from typing import Any

import discord

from src.utils.card_view import CardView
from src.utils.cards import plain
from src.utils.i18n import guild_language, language_for, t
from src.utils.moods import MOOD_NAMES, MOODS

LATER = "later"


class OfferButton(discord.ui.DynamicItem[discord.ui.Button[Any]], template=r"vb:offer:(?P<choice>[a-z]+)"):
    def __init__(self, choice: str, lang: str, first: bool = False) -> None:
        self.choice = choice
        label = t("Not now", lang) if choice == LATER else t(MOOD_NAMES.get(choice, choice), lang)
        style = discord.ButtonStyle.primary if first else discord.ButtonStyle.secondary
        super().__init__(discord.ui.Button(label=label, style=style, custom_id=f"vb:offer:{choice}"))

    @classmethod
    async def from_custom_id(cls, interaction: Any, _item: Any, match: re.Match[str], /) -> OfferButton:
        return cls(match["choice"], guild_language(interaction.client, interaction.guild))

    async def callback(self, interaction: Any) -> None:
        """Play the mood like ``/mood``, with the same rules. Whoever is not in a voice channel hears so."""
        message = interaction.message
        if self.choice != LATER:
            if getattr(getattr(interaction.user, "voice", None), "channel", None) is None:
                await interaction.response.send_message(
                    view=plain(t("Join a voice channel first, then I'll come along.", language_for(interaction))), ephemeral=True)
                return
            if self.choice not in MOODS:
                return
            cog = interaction.client.get_cog("DiscoverCommands")
            await cog.mood.callback(cog, interaction, self.choice)
        else:
            await interaction.response.defer()
        try:
            await message.delete()
        except discord.HTTPException:
            pass


class OfferView(CardView):
    def __init__(self, mood: str, lang: str) -> None:
        super().__init__(timeout=None)
        for choice in (mood, *(name for name in MOODS if name != mood), LATER):
            self.add_item(OfferButton(choice, lang, first=choice == mood))
