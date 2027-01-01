"""Tells translators what became of their texts."""

from __future__ import annotations

from typing import Any, Dict

import discord

from src.services.community.common import TRANSLATOR, short
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.part import Part


class TranslatorNews(Part):
    """Tells translators what became of their texts."""

    # ------------------------------------------------------------------ translators
    async def _translations(self, _home: Any, _data: Dict[str, Any]) -> None:
        await self.bot.translations.refresh()

    async def _translator(self, home: Any, data: Dict[str, Any]) -> None:
        """What became of a sign-up as a translator, with a few words from the team."""
        lang = guild_language(self.bot, home)
        text = t(TRANSLATOR["in" if data.get("on") else "out"], lang, language=str(data.get("language") or ""))
        if data.get("message"):
            text += f"\n\n>>> {discord.utils.escape_mentions(short(data['message'], 1000))}"
        view = CardView()
        view.add_item(discord.ui.Button(label=t("Open the translations", lang), url=self._link(data)))
        await self._tell(data["userId"], view=card(EmbedFactory(None, lang).primary(t("Your sign-up as a translator", lang), text), view))
