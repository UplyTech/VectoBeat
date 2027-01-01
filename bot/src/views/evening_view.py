"""The button below the summary of an evening. The times are in its ID, so it also works after a restart."""

from __future__ import annotations

import re
from datetime import datetime, timezone
from typing import Any

import discord

from src.services.guild_options_service import DEFAULT_ZONE, zone_of
from src.services.panel_errors import PanelError
from src.utils.card_view import CardView
from src.utils.cards import plain
from src.utils.i18n import language_for, mark, t, tn
from src.utils.permissions import manages_server

# The history notes a song a moment before or after the evening does.
MARGIN = 60
PROBLEMS = {
    "playlist_limit": mark("The plan of this server has no room for another playlist."),
    "playlist_exists": mark("This evening is already saved."),
    "evening_gone": mark("The songs of this evening are no longer in the history."),
}


class SaveEvening(discord.ui.DynamicItem[discord.ui.Button[Any]], template=r"vb:evening:(?P<begin>\d+):(?P<end>\d+)"):
    def __init__(self, begin: int, end: int, lang: str) -> None:
        self.begin, self.end = begin, end
        super().__init__(discord.ui.Button(
            label=t("Save as playlist", lang), emoji="💾", style=discord.ButtonStyle.primary, custom_id=f"vb:evening:{begin}:{end}"))

    @classmethod
    async def from_custom_id(cls, interaction: Any, _item: Any, match: re.Match[str], /) -> SaveEvening:
        return cls(int(match["begin"]), int(match["end"]), language_for(interaction))

    async def callback(self, interaction: Any) -> None:
        """Save the songs as a playlist, under the same rules as ``/playlist save``."""
        lang = language_for(interaction)
        if not manages_server(interaction.user):
            await interaction.response.send_message(view=plain(t("You need the `Manage Server` permission for this.", lang)), ephemeral=True)
            return
        await interaction.response.defer(ephemeral=True, thinking=True)
        begin, end = (datetime.fromtimestamp(moment, timezone.utc) for moment in (self.begin - MARGIN, self.end + MARGIN))
        day = datetime.fromtimestamp(self.begin, zone_of(DEFAULT_ZONE)).strftime("%Y-%m-%d %H.%M")
        data = {"name": t("Evening {day}", language_for(interaction, public=True), day=day), "from": begin.isoformat(),
                "to": end.isoformat(), "actorId": str(interaction.user.id)}
        try:
            saved = await interaction.client.panel.library.from_evening(interaction.guild, data)
        except PanelError as exc:
            text = t(PROBLEMS.get(exc.code, "I couldn't save this. Please try again later."), lang)
        else:
            text = tn("{count} song saved as `{name}`.", "{count} songs saved as `{name}`.", saved["count"], lang, name=saved["title"])
        await interaction.followup.send(view=plain(text), ephemeral=True)


class EveningView(CardView):
    def __init__(self, begin: int, end: int, lang: str) -> None:
        super().__init__(timeout=None)
        self.add_item(SaveEvening(begin, end, lang))
