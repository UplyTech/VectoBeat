"""/quiz and /karaoke."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, List, Optional, Set

import discord
from discord import app_commands
from discord.ext import commands

from src.commands.discover_commands import MOOD_CHOICES, mood_songs
from src.services.playlists.errors import PlaylistStorageError
from src.services.quiz.common import CHOICES
from src.services.quiz_service import Quiz
from src.services.quiz.titles import playable
from src.utils.cards import plain
from src.utils.command_topics import FUN, about
from src.utils.i18n import language_for, mark, t
from src.utils.replies import send_short, short_answer

logger = logging.getLogger("VectoBeat.QuizCommands")


class QuizCommands(commands.Cog):
    help_area = mark("Quiz and karaoke")
    help_place = 50

    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._running: Set[asyncio.Task[None]] = set()

    quiz = app_commands.Group(name="quiz", description="Guess songs together.", guild_only=True)

    def _player(self, inter: Any) -> Any:
        return self.bot.lavalink.player_manager.get(inter.guild.id)

    @quiz.command(name="start", description="Start a quiz. The music goes on afterwards.",
                  extras=about(topic=FUN, place=4, words="quiz game guess spiel raten"))
    @app_commands.describe(
        mood="Which songs? Without a choice: party", playlist="Or the songs of a saved playlist of this server", rounds="Number of songs")
    @app_commands.choices(mood=MOOD_CHOICES)
    async def start(
        self, inter: discord.Interaction, mood: str = "party", playlist: Optional[str] = None, rounds: app_commands.Range[int, 3, 15] = 8
    ) -> None:
        assert inter.guild is not None
        controls = self.bot.get_cog("MusicControls")
        player = self._player(inter)
        if player and player.fetch("quiz"):
            await short_answer(inter, "A quiz is already running. `/quiz stop` ends it.")
            return
        # A quiz interrupts the music, so the rule for /stop holds.
        if player and player.current and (error := controls._require_dj(inter)) is not None:
            await send_short(inter, error)
            return
        if not await controls._throttle_command(inter, "play"):
            return
        await inter.response.defer()
        player = await controls.come_along(inter)
        if not player:
            return
        songs = playable(await self._songs(inter, mood, playlist))
        if len(songs) < CHOICES:
            await short_answer(inter, "Not enough songs for a quiz. I need at least four different ones.")
            return
        if player.fetch("quiz"):  # somebody else was faster
            await short_answer(inter, "A quiz is already running. `/quiz stop` ends it.")
            return
        lang = language_for(inter, public=True)
        game = Quiz(self.bot, player, inter.channel, songs, rounds=rounds, lang=lang)
        player.store("quiz", game)
        await inter.followup.send(view=plain(t("The quiz begins. Listen and press the right title.", lang)))
        task = asyncio.create_task(self._run(game))
        self._running.add(task)
        task.add_done_callback(self._running.discard)

    @staticmethod
    async def _run(game: Quiz) -> None:
        try:
            await game.run()
        except Exception:
            logger.exception("Quiz failed in guild %s", game.player.guild_id)

    async def _songs(self, inter: Any, mood: str, playlist: Optional[str]) -> List[Any]:
        if not playlist:
            return await mood_songs(self.bot, inter.guild, mood)
        try:
            tracks, _meta = await self.bot.playlist_service.load_playlist(inter.guild.id, playlist)
        except PlaylistStorageError:
            return []
        allowed, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(inter.guild.id, tracks)
        return allowed

    @quiz.command(name="stop", description="End the quiz. The music goes on.")
    async def stop(self, inter: discord.Interaction) -> None:
        player = self._player(inter)
        game = player.fetch("quiz") if player else None
        if game is None:
            await short_answer(inter, "No quiz is running.")
            return
        if (error := self.bot.get_cog("MusicControls")._require_dj(inter)) is not None:
            await send_short(inter, error)
            return
        game.end()
        await inter.response.send_message(view=plain(t("The quiz is over", language_for(inter))), ephemeral=True)

    @app_commands.command(name="karaoke", description="Show the lyrics line by line while the song plays.",
                          extras=about(topic=FUN, place=3, words="lyrics sing text songtext liedtext singen"))
    async def karaoke(self, inter: discord.Interaction) -> None:
        """Start, or stop if it is running."""
        if inter.guild is None:
            await inter.response.send_message(view=plain(t("This command only works on a server.", language_for(inter))), ephemeral=True)
            return
        player = self._player(inter)
        lang = language_for(inter, public=True)
        if await self.bot.karaoke.stop(inter.guild.id):
            await inter.response.send_message(view=plain(t("Karaoke is off.", language_for(inter))), ephemeral=True)
            return
        if not player or not player.current or player.fetch("quiz"):
            await short_answer(inter, "Nothing is playing right now.")
            return
        await inter.response.defer(ephemeral=True)
        if await self.bot.karaoke.start(player, inter.channel, lang):
            await inter.followup.send(view=plain(t("Karaoke is on. `/karaoke` ends it again.", language_for(inter))), ephemeral=True)
            return
        await inter.followup.send(view=plain(t("I found no lyrics with times for this song.", language_for(inter))), ephemeral=True)


async def setup(bot: Any) -> None:
    await bot.add_cog(QuizCommands(bot))
