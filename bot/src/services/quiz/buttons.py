"""The answers as buttons."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any

import discord

from src.services.quiz.common import ANSWER_SECONDS
from src.services.quiz.titles import tidy_title
from src.utils.card_view import CardView
from src.utils.cards import plain
from src.utils.i18n import language_for, t

if TYPE_CHECKING:
    from src.services.quiz_service import Quiz


class QuizView(CardView):
    """The titles to choose from. What somebody picks stays private until the end of the round."""

    def __init__(self, quiz: Quiz) -> None:
        super().__init__(timeout=ANSWER_SECONDS + 5)
        for place, title in enumerate(quiz.choices):
            self.add_item(QuizButton(quiz, place, tidy_title(title)[:80]))


class QuizButton(discord.ui.Button[Any]):
    def __init__(self, quiz: Quiz, place: int, title: str) -> None:
        super().__init__(label=title, style=discord.ButtonStyle.primary, row=place)
        self.quiz, self.place = quiz, place

    async def callback(self, interaction: Any) -> None:
        lang = language_for(interaction)
        result = await self.quiz.guess(interaction.user.id, self.place)
        text = {
            "counted": t("Your answer counts: {answer}", lang, answer=str(self.label)),
            "again": t("You have already answered. The first answer counts.", lang),
            "late": t("Too late, this round is over.", lang),
        }[result]
        await interaction.response.send_message(view=plain(text), ephemeral=True)
