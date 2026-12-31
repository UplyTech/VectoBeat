"""The very first song on a server: one friendly line in the chat, and a small celebration in the Control Panel.

The key belongs to the statistics of the server and is deleted with them. Servers that played music
before this existed are only marked, so nobody congratulates them years later.
"""

from __future__ import annotations

import json
import logging
import time
from typing import Any, Dict, Optional

import discord

from src.services.listening_stats_service import ListeningStats
from src.utils.cards import plain
from src.utils.i18n import guild_language, t

logger = logging.getLogger("VectoBeat.FirstSong")
# The Control Panel celebrates for a day. Whoever opens it later has long been used to the bot.
CELEBRATE_SECONDS = 24 * 3600
JUST_NOW_SECONDS = 120
TIDY_SECONDS = 600.0


def key_of(guild_id: int) -> str:
    return ListeningStats._key(guild_id, "first-song")


async def celebrated(redis: Any, guild_id: int) -> Optional[Dict[str, Any]]:
    """Return the first song while it is still news, for the state of the player."""
    stored = json.loads(await redis.get(key_of(guild_id)) or "null")
    if not stored or not stored["at"] or time.time() - stored["at"] > CELEBRATE_SECONDS:
        return None
    return {"title": stored["title"], "at": int(stored["at"] * 1000)}


class FirstSong:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._known: set[int] = set()

    async def _is_first(self, redis: Any, guild_id: int) -> bool:
        """The event that writes the history may come before or after this one, so one fresh entry is fine."""
        since = await redis.get(ListeningStats._key(guild_id, "since"))
        if len(await redis.lrange(f"panel:history:{guild_id}", 0, 1)) > 1:
            return False
        return not since or time.time() - discord.utils.parse_time(since).timestamp() < JUST_NOW_SECONDS

    async def started(self, player: Any, track: Any) -> None:
        guild_id = player.guild_id
        if guild_id in self._known:
            return
        self._known.add(guild_id)
        redis = self.bot.playlist_service._redis
        if await redis.get(key_of(guild_id)):
            return
        first = await self._is_first(redis, guild_id)
        title = str(track.title)
        entry = json.dumps({"title": title, "at": time.time() if first else 0})
        if not await redis.set(key_of(guild_id), entry, nx=True) or not first:
            return
        messages = self.bot.session.messages
        channel = messages.channel_for(player)
        if channel is None:
            return
        guild = self.bot.get_guild(guild_id)
        lang = guild_language(self.bot, guild)
        text = t(
            "**{title}** is the very first song on this server. Remember it, one day somebody will ask.",
            lang, title=discord.utils.escape_markdown(title),
        )
        tidy = {"delete_after": TIDY_SECONDS} if messages.is_music_channel(guild, channel) else {}
        try:
            await channel.send(view=plain(text), silent=True, allowed_mentions=discord.AllowedMentions.none(), **tidy)
        except discord.HTTPException as exc:
            logger.info("First song not celebrated in guild %s: %s", guild_id, exc)
