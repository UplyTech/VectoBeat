"""The command /play."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.music.common import MSG_NOTHING_FOUND, URL_REGEX
from src.commands.shared.common import MSG_GUILD_ONLY
from src.services.bot_options import option
from src.utils.cards import plain
from src.utils.command_topics import PLAY, about
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart
from src.utils.replies import short_answer
from src.utils.tracks import load_kind
from src.utils.youtube import LINK_REFUSED, refused


class Playing(CommandPart):
    """The command /play."""

    # ------------------------------------------------------------------ commands
    @app_commands.command(name="play", description="Play a song or a playlist.",
                          extras=about(topic=PLAY, place=0, words="song music listen link spotify youtube musik hören abspielen lied spielen", example="Rooftop Static"))
    @app_commands.describe(query="A song title or a link to a song or playlist")
    async def play(self, inter: discord.Interaction, query: str) -> None:
        """Queue one or more tracks based on a search query or direct URL."""
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if not await self._throttle_command(inter, "play"):
            return
        await inter.response.defer()
        await self.play_query(inter, query)

    async def play_query(self, inter: discord.Interaction, query: str) -> None:
        """Search and add what was found. The answer has been deferred before."""
        assert inter.guild is not None
        player = await self.come_along(inter)
        if not player:
            return
        if not URL_REGEX.match(query.strip()) and await option(self.bot, inter.guild.id, "streamerMode"):
            # Without the name nearly every result would be taken out again.
            query = f"NoCopyrightSounds {query}"
        if refused(query):
            await short_answer(inter, LINK_REFUSED)
            return
        results = await self._resolve(query)
        kind = load_kind(results)
        if kind == "error":
            await short_answer(inter, "I couldn't load this song.")
            return
        if not results.tracks:
            await short_answer(inter, MSG_NOTHING_FOUND)
            return
        tracks = list(results.tracks)
        if kind != "playlist":
            await self.add_songs(inter, player, tracks)
            return
        playlist_info = getattr(results, "playlist_info", None)
        selected_idx = getattr(playlist_info, "selected_track", -1)
        if isinstance(selected_idx, int) and 0 <= selected_idx < len(tracks):
            # Align order to the playlist selection while keeping the original sequence intact.
            tracks = tracks[selected_idx:] + tracks[:selected_idx]
        await self.add_songs(inter, player, tracks, several=True, name=getattr(playlist_info, "name", None))
