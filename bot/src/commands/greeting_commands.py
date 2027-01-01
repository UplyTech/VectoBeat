"""/greeting: a few seconds of a song when you come into the voice channel."""

from __future__ import annotations

import logging
from typing import Any

import discord
from discord import app_commands
from discord.ext import commands
from redis import RedisError

from src.services.greeting_service import LONGEST_SECONDS
from src.utils.cards import plain
from src.utils.command_topics import FUN, about
from src.utils.i18n import language_for, mark, t
from src.utils.replies import short_answer
from src.utils.time import ms_to_clock
from src.utils.youtube import LINK_REFUSED, refused

logger = logging.getLogger("VectoBeat.Greeting")


class GreetingCommands(commands.Cog):
    help_area = mark("Greeting")
    help_place = 45

    def __init__(self, bot: Any) -> None:
        self.bot = bot

    greeting = app_commands.Group(name="greeting", description="A few seconds of your song when you join the voice channel.")

    @property
    def _greetings(self) -> Any:
        return self.bot.panel.rules.greetings

    @greeting.command(name="set", description="Choose the song that plays when you join.",
                      extras=about(topic=FUN, place=5, words="intro entrance join begrüßung begrüßungslied einlauf beitreten", example="Eye of the Tiger"))
    @app_commands.describe(song="Name or link", start="Second of the song to begin with", seconds="How long, at most 5 seconds")
    async def set(self, inter: discord.Interaction, song: str, start: app_commands.Range[int, 0, 3600] = 0,
                  seconds: app_commands.Range[int, 1, LONGEST_SECONDS] = LONGEST_SECONDS) -> None:
        lang = language_for(inter)
        await inter.response.defer(ephemeral=True)
        if refused(song):
            await short_answer(inter, LINK_REFUSED)
            return
        try:
            found = await self.bot.get_cog("MusicControls")._resolve(song)
            track = next((entry for entry in found.tracks or [] if not entry.is_stream), None)
            if track is None:
                await short_answer(inter, "I found nothing for this search.")
                return
            chosen = await self._greetings.set(inter.user.id, track, start, seconds)
        except RedisError as exc:
            logger.warning("Greeting not stored: %s", exc)
            await short_answer(inter, "This does not work right now. Please try again later.")
            return
        text = t("**{title}** greets you from {start} on, for {seconds} s. It plays on every server that has switched greetings on.", lang,
                 title=discord.utils.escape_markdown(chosen["title"])[:200], start=ms_to_clock(chosen["start"] * 1000), seconds=chosen["seconds"])
        await inter.followup.send(view=plain(text), ephemeral=True)

    @greeting.command(name="show", description="Which song greets you?")
    async def show(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        chosen = await self._greetings.get(inter.user.id)
        text = t("**{title}**, from {start} on, for {seconds} s.", lang, title=discord.utils.escape_markdown(chosen["title"])[:200],
                 start=ms_to_clock(chosen["start"] * 1000), seconds=chosen["seconds"]) if chosen else t("You have no greeting yet. `/greeting set` chooses a song.", lang)
        await inter.response.send_message(view=plain(text), ephemeral=True)

    @greeting.command(name="remove", description="No longer greet me with a song.")
    async def remove(self, inter: discord.Interaction) -> None:
        await self._greetings.clear(inter.user.id)
        await inter.response.send_message(view=plain(t("Done, your greeting is deleted.", language_for(inter))), ephemeral=True)


async def setup(bot: Any) -> None:
    await bot.add_cog(GreetingCommands(bot))
