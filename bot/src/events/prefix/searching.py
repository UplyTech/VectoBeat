"""Commands that only exist as a message."""

from __future__ import annotations

from typing import Any, List

import discord
import lavalink

from src.events.prefix.common import LYRICS_LINES, MSG_NOTHING_PLAYING, SEARCH_SECONDS
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part
from src.utils.replies import short_answer
from src.utils.time import ms_to_clock
from src.utils.tracks import visible_song
from src.utils.youtube import LINK_REFUSED, refused


class SearchView(CardView):
    """The list of songs to pick from. Several can be added one after another."""

    def __init__(self, controls: Any, tracks: List[lavalink.AudioTrack], lang: str) -> None:
        super().__init__(timeout=SEARCH_SECONDS)
        options = [
            discord.SelectOption(label=track.title[:100] or "–", description=track.author[:100] or None, value=str(index))
            for index, track in enumerate(tracks[:25])
        ]
        select: discord.ui.Select[Any] = discord.ui.Select(placeholder=t("Choose a song", lang), options=options)

        async def play(interaction: discord.Interaction) -> None:
            await controls.play.callback(controls, interaction, tracks[int(select.values[0])].uri)

        select.callback = play  # type: ignore[method-assign]
        self.add_item(select)


class PrefixSearch(Part):
    """Commands that only exist as a message."""

    # ------------------------------------------------------------------ commands without a slash command
    async def search(self, inter: discord.Interaction, query: str) -> None:
        """Show the results of a search. Picking one is the same as playing its link."""
        controls = self.bot.get_cog("MusicControls")
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id, lang)  # type: ignore[union-attr]
        if not await controls._throttle_command(inter, "search"):
            return
        if not await controls._ensure_lavalink_available(inter, factory):
            return
        await inter.response.defer(ephemeral=True)
        if refused(query):
            await inter.followup.send(view=card(factory.warning(t(LINK_REFUSED, lang))), ephemeral=True)
            return
        results = await controls._resolve(query)
        found = [track for track in results.tracks or [] if track.uri]
        tracks, allowed = await controls._apply_source_policy(inter.guild, found)
        if not tracks:
            text = controls._source_policy_blocked(allowed, lang) if found else t("I found nothing for this search.", lang)
            await inter.followup.send(view=card(factory.warning(text)), ephemeral=True)
            return
        lines = [f"`{index}` {track.title} — {ms_to_clock(track.duration or 0)}" for index, track in enumerate(tracks, 1)]
        embed = factory.primary(t("Search results", lang), "\n".join(lines))
        await inter.followup.send(view=card(embed, SearchView(controls, tracks, lang)), ephemeral=True)

    async def lyrics(self, inter: discord.Interaction, *, private: bool = False) -> None:
        """Show the lines around the current one, and a link to all of them. The button answers privately."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id, lang)  # type: ignore[union-attr]
        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if not player or not player.is_playing or not visible_song(player):
            await short_answer(inter, MSG_NOTHING_PLAYING)
            return
        await inter.response.defer(ephemeral=private)
        track = player.current
        service = self.bot.lyrics_service
        found = player.fetch("lyrics_payload") or await service.fetch(
            title=track.title, artist=track.author, duration_ms=track.duration
        )
        text = service.snippet(found, position_ms=player.position, window=LYRICS_LINES, lang=lang) if found else None
        if not text:
            warning = factory.warning(t("I found no lyrics for this song.", lang))
            await inter.followup.send(view=card(warning), ephemeral=True)
            return
        await inter.followup.send(view=card(factory.primary(track.title, text)), ephemeral=private)
