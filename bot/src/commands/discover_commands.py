"""Ways to music without a title: a mood, a radio station, or a file of your own."""

from __future__ import annotations

import asyncio
import logging
import random
from typing import Any, Dict, List, Sequence, Tuple

import discord
from discord import app_commands
from discord.ext import commands

from src.services.bot_options import option
from src.services.own_files import MAX_FILES, is_sound, load
from src.utils.command_info import PLAY, about
from src.utils.i18n import language_for, mark, t
from src.utils.replies import short_answer

# The same moods as on the website, frontend/lib/welcome.ts.
MOODS: Dict[str, Tuple[str, ...]] = {
    "party": ("feel good dance pop", "disco funk party", "house party music", "dance hits"),
    "focus": ("lofi study beat", "calm piano instrumental", "ambient instrumental", "soft electronic instrumental"),
    "chill": ("chill indie", "neo soul chill", "acoustic chill", "downtempo electronic"),
    "gaming": ("electro gaming music", "drum and bass", "synthwave instrumental", "epic orchestral music"),
}
MOOD_CHOICES = [
    app_commands.Choice(name="Party: loud and fast, everyone sings", value="party"),
    app_commands.Choice(name="Focus: quiet beats without lyrics", value="focus"),
    app_commands.Choice(name="Chill: for talking late at night", value="chill"),
    app_commands.Choice(name="Gaming: energy for the next round", value="gaming"),
]
MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_NO_SOUND = mark("I can only play sound files such as MP3, FLAC, OGG, WAV or M4A.")

logger = logging.getLogger("VectoBeat.Discover")


async def mood_songs(bot: Any, guild: Any, mood: str) -> List[Any]:
    """Return a mix of songs for a mood, in any order."""
    queries = [*MOODS[mood]]
    if await option(bot, guild.id, "streamerMode"):
        queries = [f"NoCopyrightSounds {query}" for query in queries]
    songs = await bot.panel._starter_songs(guild, queries)
    random.shuffle(songs)  # NOSONAR: order of songs, not a secret
    return songs


class DiscoverCommands(commands.Cog):
    help_area = mark("Mood, radio and files")
    help_place = 20

    def __init__(self, bot: Any) -> None:
        self.bot = bot

    @property
    def _controls(self) -> Any:
        return self.bot.get_cog("MusicControls")

    async def _begin(self, inter: Any) -> Any:
        """Join the voice channel of this person. Returns the player, or None after an answer."""
        if inter.guild is None:
            await inter.response.send_message(t(MSG_GUILD_ONLY, language_for(inter)), ephemeral=True)
            return None
        if not await self._controls._throttle_command(inter, "play"):
            return None
        if not inter.response.is_done():
            await inter.response.defer()
        return await self._controls.come_along(inter)

    @app_commands.command(name="mood", description="Play a mix that fits your mood.",
                          extras=about(topic=PLAY, place=2, words="mood party focus chill gaming stimmung laune konzentration", example="party"))
    @app_commands.describe(mood="How do you feel?")
    @app_commands.choices(mood=MOOD_CHOICES)
    async def mood(self, inter: discord.Interaction, mood: str) -> None:
        player = await self._begin(inter)
        if not player:
            return
        songs = await mood_songs(self.bot, inter.guild, mood)
        if not songs:
            await short_answer(inter, "I found nothing for this search.")
            return
        await self._controls.add_songs(inter, player, songs, several=True)

    @app_commands.command(name="radio", description="Play a radio station from all over the world.",
                          extras=about(topic=PLAY, place=3, words="radio station sender", example="jazz"))
    @app_commands.describe(station="Name of the station, or a genre such as jazz")
    async def radio(self, inter: discord.Interaction, station: str) -> None:
        """A station has no end, so whatever is waiting is played before it."""
        player = await self._begin(inter)
        if not player:
            return
        try:
            found = await self.bot.radio.find(station)
        except Exception as exc:
            logger.warning("Radio list not available: %r", exc)
            await short_answer(inter, "I can't reach the list of radio stations right now. Please try again later.")
            return
        tracks = list((await self.bot.lavalink.get_tracks(found.url)).tracks or []) if found else []
        if not found or not tracks:
            await short_answer(inter, "I can't play this station. Try another one.")
            return
        track = tracks[0]
        track.title, track.author = found.name, found.country or t("Radio", language_for(inter, public=True))
        # Lavalink gives a stream the largest number there is as its length.
        track.duration = 0
        await self._controls.add_songs(inter, player, [track], own=True)

    @radio.autocomplete("station")
    async def stations(self, _inter: discord.Interaction, current: str) -> List[app_commands.Choice[str]]:
        try:
            found = await asyncio.wait_for(self.bot.radio.search(current), 2.5)
        except Exception as exc:
            logger.debug("No suggestions for radio stations: %r", exc)
            return []
        return [app_commands.Choice(name=f"{entry.name} · {entry.country}"[:100].rstrip(" ·"), value=entry.name) for entry in found]

    @app_commands.command(name="playfile", description="Play a sound file from your device.",
                          extras=about(topic=PLAY, place=4, words="file upload mp3 datei hochladen eigene"))
    @app_commands.describe(file="MP3, FLAC, OGG, WAV or M4A")
    async def playfile(self, inter: discord.Interaction, file: discord.Attachment) -> None:
        await self.play_files(inter, [file])

    async def play_files(self, inter: Any, files: Sequence[Any]) -> None:
        """Play attachments, also those from the music channel."""
        if inter.guild is None:
            await inter.response.send_message(t(MSG_GUILD_ONLY, language_for(inter)), ephemeral=True)
            return
        sounds = [entry for entry in files if is_sound(entry)][:MAX_FILES]
        if not sounds:
            await short_answer(inter, MSG_NO_SOUND)
            return
        player = await self._begin(inter)
        if not player:
            return
        tracks = [track for entry in sounds if (track := await load(self.bot.lavalink, entry))]
        if not tracks:
            await short_answer(inter, "I couldn't load this song.")
            return
        await self._controls.add_songs(inter, player, tracks, several=len(tracks) > 1, own=True)


async def setup(bot: Any) -> None:
    await bot.add_cog(DiscoverCommands(bot))
