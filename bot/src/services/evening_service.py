"""The end of an evening: a summary with a button for a playlist, a short goodbye, or nothing.

The songs of the evening are kept with the player and are gone with it.
"""

from __future__ import annotations

import logging
import time
from collections import Counter
from typing import Any, Dict

import discord

from src.services.bot_options import option
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t, tn
from src.utils.time import ms_to_clock
from src.utils.tone import say
from src.utils.tracks import continues
from src.views.evening_view import EveningView

logger = logging.getLogger("VectoBeat.Evening")
MIN_SONGS = 5
# In the music channel the summary goes away, so that the channel stays tidy.
TIDY_SECONDS = 3600.0


class Evenings:
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    @staticmethod
    def _close_song(evening: Dict[str, Any]) -> None:
        """Add how long the last song really ran."""
        began, duration = evening.pop("running", (None, 0))
        if began is not None:
            evening["ms"] += min(int((time.monotonic() - began) * 1000), duration)

    def count(self, player: Any, track: Any) -> None:
        evening = player.fetch("evening") or {"from": int(time.time()), "songs": Counter(), "ms": 0}
        self._close_song(evening)
        if not continues(track):
            evening["songs"][track.title] += 1
        evening["running"] = (time.monotonic(), int(track.duration or 0))
        player.store("evening", evening)

    def song_ended(self, player: Any) -> None:
        if evening := player.fetch("evening"):
            self._close_song(evening)

    async def finish(self, player: Any) -> None:
        """Say goodbye, once per evening and only if at least five songs ran."""
        evening = player.fetch("evening")
        player.store("evening", None)
        if not evening or sum(evening["songs"].values()) < MIN_SONGS:
            return
        self._close_song(evening)
        choice = await option(self.bot, player.guild_id, "eveningSummary")
        guild = self.bot.get_guild(player.guild_id)
        channel = self.bot.session.messages.channel_for(player)
        if choice == "silent" or not channel:
            return
        lang = guild_language(self.bot, guild)
        tidy = {"delete_after": TIDY_SECONDS} if self.bot.session.messages.is_music_channel(guild, channel) else {}
        try:
            if choice == "goodbye":
                await channel.send(view=plain(say(self.bot, guild.id, "That's it for today. See you next time!", lang)), silent=True, **tidy)
                return
            embed = self._summary(guild, evening, lang)
            view = EveningView(evening["from"], int(time.time()), lang)
            await channel.send(view=card(embed, view), silent=True, allowed_mentions=discord.AllowedMentions.none(), **tidy)
        except discord.HTTPException as exc:
            logger.warning("Summary not sent in guild %s: %s", guild.id, exc)

    def _summary(self, guild: Any, evening: Dict[str, Any], lang: str) -> discord.Embed:
        songs = evening["songs"]
        lines = [f"{tn('{count} song', '{count} songs', sum(songs.values()), lang)} • {ms_to_clock(evening['ms'])}"]
        title, plays = songs.most_common(1)[0]
        if plays > 1:
            name = discord.utils.escape_markdown(title)
            lines.append(t("Most requested: **{song}**, {count} times", lang, song=name, count=plays))
        return EmbedFactory(guild.id, lang).primary(say(self.bot, guild.id, "That was your evening", lang), "\n".join(lines))
