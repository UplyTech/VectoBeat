"""The bot asks whether it should play when a voice channel fills up. At most once an evening, and only if the server wants it."""

from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

import discord

from src.services import seats
from src.services.bot_options import option
from src.services.guild_options_service import GuildOptions, zone_of
from src.services.listening_stats_service import evening_of
from src.utils.cards import plain
from src.utils.i18n import guild_language, tn
from src.utils.moods import mood_for
from src.views.offer_view import OfferView

logger = logging.getLogger("VectoBeat.Initiative")

FILLED = 3
MARKER_SECONDS = 36 * 3600
OFFER_SECONDS = 20 * 60.0


class Initiative:
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    async def somebody_joined(self, guild: Any, channel: Any) -> bool:
        """Ask in the music channel if enough people are there and no music plays. Returns whether it has asked."""
        others = [user for user in channel.voice_states if user not in seats.own_ids(self.bot)]
        if len(others) < FILLED or channel == getattr(guild, "afk_channel", None):
            return False
        player = self.bot.lavalink.player_manager.get(guild.id)
        if (player and player.is_connected) or (seats.extras(self.bot) and self.bot.extras.in_channel(guild.id, channel.id)[0]):
            return False
        place = self.bot.session.messages.music_channel(guild)
        if place is None or not await option(self.bot, guild.id, "askToPlay"):
            return False
        known = await self.bot.panel._look_up(guild, others)
        people = sum(1 for user in others if not (known.get(user) or {}).get("bot"))
        if people < FILLED:
            return False
        redis = self.bot.playlist_service._redis
        now = datetime.now(timezone.utc)
        zone = zone_of((await GuildOptions(redis).get(guild.id))["timezone"])
        day, _weekday, _hour = evening_of(now, zone)
        if not await redis.set(f"panel:ran:{guild.id}:offer:{day}", "1", nx=True, ex=MARKER_SECONDS):
            return False
        lang = guild_language(self.bot, guild)
        text = tn("{count} person is in {channel}. Shall I play something?", "{count} people are in {channel}. Shall I play something?",
                  people, lang, channel=f"<#{channel.id}>")
        try:
            await place.send(view=plain(text, OfferView(mood_for(now.astimezone(zone)), lang)), silent=True, delete_after=OFFER_SECONDS,
                             allowed_mentions=discord.AllowedMentions.none())
        except discord.HTTPException as exc:
            logger.warning("Could not ask in guild %s: %s", guild.id, exc)
            return False
        return True
