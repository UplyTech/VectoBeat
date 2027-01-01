"""The button for voting on a skip."""

from __future__ import annotations

from typing import Optional
from typing import TYPE_CHECKING

import discord
import lavalink

from src.commands.music.common import VOTE_BUTTON_SECONDS
from src.services import seats
from src.utils.card_view import CardView
from src.utils.i18n import t

if TYPE_CHECKING:
    from src.commands.music_controls import MusicControls


class VoteSkipView(CardView):
    """Button below a vote, so that others can join in without typing."""

    def __init__(self, controls: MusicControls, track: lavalink.AudioTrack, lang: str) -> None:
        super().__init__(timeout=VOTE_BUTTON_SECONDS)
        self.controls = controls
        self.track = track
        self.origin: Optional[discord.Interaction] = None
        self.skip_too.label = t("Skip too", lang)

    async def interaction_check(self, interaction: discord.Interaction, /) -> bool:
        seats.choose(self.controls.bot, interaction)
        return True

    @discord.ui.button(emoji="⏭️", style=discord.ButtonStyle.primary)
    async def skip_too(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        await self.controls.vote_to_skip(interaction, self)

    async def on_timeout(self) -> None:
        """Remove the button, it no longer works."""
        if self.origin:
            try:
                await self.origin.edit_original_response(view=self.closed())
            except discord.HTTPException:
                pass
