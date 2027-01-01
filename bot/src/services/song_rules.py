"""Rules a server sets for songs: who may add and sort, how long they are, how many per person.

A server can let the listeners vote. The votes live with the player, so that a vote from
Discord and one from the website count for the same question.
"""

from __future__ import annotations

from typing import Any, Awaitable, Callable, Optional

import discord

from src.services import seats
from src.services.voting.common import VOTE_SECONDS
from src.services.voting.votes import Proposal, _answer, _count, _done, _title, missing_votes, open_votes, propose
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t


async def ask_listeners(
    bot: Any, inter: discord.Interaction, player: Any, kind: str, label: str, run: Callable[[], Awaitable[Any]]
) -> None:
    """Open a vote with a button. Whoever asks has already voted. Someone alone in the channel decides."""
    proposal = propose(player, kind, label, inter.user.id, run)
    try:
        counted = await _count(bot, inter, player, proposal)
    except PermissionError:
        open_votes(player).pop(proposal.id, None)
        return
    lang = language_for(inter, public=True)
    factory = EmbedFactory(inter.guild.id, lang)
    if not counted or counted[0] <= 0:
        await _answer(inter, view=card(factory.success(_done(bot, inter.guild.id, kind, lang), label)))
        return
    view = SongVoteView(bot, player, proposal, lang)
    view.origin = inter
    await _answer(inter, view=card(factory.primary(_title(kind, lang), f"{label}\n{missing_votes(counted[0], lang)}"), view))


class SongVoteView(CardView):
    """Button below a vote on a song or on the order of the queue."""

    def __init__(self, bot: Any, player: Any, proposal: Proposal, lang: str) -> None:
        super().__init__(timeout=VOTE_SECONDS)
        self.bot = bot
        self.player = player
        self.proposal = proposal
        self.origin: Optional[discord.Interaction] = None
        self.lang = lang
        self.agree.label = t("I'm for it", lang)

    async def interaction_check(self, interaction: discord.Interaction, /) -> bool:
        seats.choose(self.bot, interaction)
        return True

    @discord.ui.button(emoji="👍", style=discord.ButtonStyle.primary)
    async def agree(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        own = language_for(interaction)
        try:
            counted = await _count(self.bot, interaction, self.player, self.proposal)
        except PermissionError:
            return
        factory = EmbedFactory(interaction.guild.id, self.lang)
        if counted is None:
            self.stop()
            await interaction.response.edit_message(view=self.closed())
            await interaction.followup.send(view=card(EmbedFactory(interaction.guild.id, own).warning(t("This vote is over.", own))), ephemeral=True)
        elif counted[0] <= 0:
            self.stop()
            await interaction.response.edit_message(view=card(factory.success(_done(self.bot, interaction.guild.id, self.proposal.kind, self.lang), self.proposal.label)))
        elif counted[1]:
            text = f"{t('You have already voted.', own)} {missing_votes(counted[0], own)}"
            await interaction.response.send_message(view=card(EmbedFactory(interaction.guild.id, own).warning(_title(self.proposal.kind, own), text)), ephemeral=True)
        else:
            text = f"{self.proposal.label}\n{missing_votes(counted[0], self.lang)}"
            await interaction.response.edit_message(view=card(factory.primary(_title(self.proposal.kind, self.lang), text), self))

    async def on_timeout(self) -> None:
        """Remove the button, it no longer works."""
        if self.origin:
            try:
                await self.origin.edit_original_response(view=self.closed())
            except discord.HTTPException:
                pass
