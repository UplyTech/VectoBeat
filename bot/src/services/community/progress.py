"""Reports songs for achievements and rankings."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import discord
import lavalink

from src.services.bot_options import option
from src.services.community.common import METALS, NIGHT_HOURS, PEOPLE_AT_ONCE, QUIET, logger
from src.services.listening_stats.common import CONSENT
from src.services.listening_stats.months import evening_of
from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.part import Part
from src.views.community_view import AchievementView


class Progress(Part):
    """Reports songs for achievements and rankings."""

    # ------------------------------------------------------------------ achievements
    @lavalink.listener(lavalink.events.TrackStartEvent)
    async def on_track_start(self, event: lavalink.events.TrackStartEvent) -> None:
        self._active.add(int(event.player.guild_id))

    async def server_sums(self, guild_id: int) -> Dict[str, int]:
        """What a server has heard so far, without anybody's ID."""
        stats = self.bot.panel.stats
        today = evening_of(datetime.now(timezone.utc), await stats.zone(guild_id))[0]
        months = await stats.months(guild_id, today)
        total, single, _first = await stats.merged(guild_id, [f"m:{month}" for month in months])
        counts: Counter[str] = total
        songs = [plays for field, plays in counts.items() if field.startswith("s:")]
        return {
            "songs": counts["n"],
            "hours": counts["ms"] // 3_600_000,
            "evenings": sum(1 for month in single for field in month if field.startswith("d:")),
            "artists": sum(1 for field in counts if field.startswith("a:")),
            "nightSongs": sum(plays for field, plays in counts.items() if field.startswith("h:") and field.split(":")[2] in NIGHT_HOURS),
            "repeats": max(songs, default=0),
            "newYear": sum(1 for month, sums in zip(months, single) if month.endswith("-12") and sums["d:31"]),
        }

    async def _people(self, guild_id: int) -> List[Dict[str, Any]]:
        """People who let their songs be counted and added some here this month."""
        stats = self.bot.panel.stats
        today = evening_of(datetime.now(timezone.utc), await stats.zone(guild_id))[0]
        listed = await stats._redis.hgetall(stats._key(guild_id, f"people:m:{today.isoformat()[:7]}"))
        people = []
        for user_id in list(listed)[:PEOPLE_AT_ONCE]:
            if await stats._redis.hexists(CONSENT, user_id):
                own = await stats.person({"actorId": user_id})
                people.append({"id": user_id, "songs": own["songs"], "favorites": own["favorites"], "servers": len(own["servers"])})
        return people

    async def report_progress(self) -> None:
        active, self._active = self._active, set()
        for guild_id in active:
            guild = self.bot.get_guild(guild_id)
            if guild is None:
                continue
            try:
                answer = await self.ask("progress", guildId=str(guild_id), server=await self.server_sums(guild_id), people=await self._people(guild_id))
                if answer and answer.get("news"):
                    await self.deliver(guild, answer["news"])
            except Exception:
                logger.exception("Achievements of guild %s not checked", guild_id)

    async def deliver(self, guild: Any, news: List[Dict[str, Any]]) -> None:
        """Tell people what they have won, the way the server wants it. The usual way is a private message."""
        choice = await option(self.bot, guild.id, "achievementNotice")
        if choice == "silent":
            return
        lang = guild_language(self.bot, guild)
        mine: Dict[Optional[str], List[str]] = {}
        for entry in news:
            title, how = (entry[part].get(lang) or entry[part]["en"] for part in ("title", "how"))
            metal = METALS.get(entry.get("metal") or "")
            line = f"**{title}**{f' ({t(metal, lang)})' if metal else ''}\n{how}"
            mine.setdefault(entry.get("userId"), []).append(line)
        for user_id, lines in mine.items():
            heading = t("New for you", lang) if user_id else t("New for {server}", lang, server=guild.name)
            text = "\n\n".join(lines[:8])
            view = AchievementView(lang, may_stop=bool(user_id) and choice == "private")
            if choice == "private":
                receiver = user_id or guild.owner_id
                if receiver:
                    await self._tell(receiver, view=card(EmbedFactory(None, lang).primary(heading, text), view))
                continue
            player = self.bot.lavalink.player_manager.get(guild.id)
            messages = self.bot.session.messages
            channel = messages.channel_for(player) if player else messages.music_channel(guild)
            if channel is None:
                continue
            if user_id:
                text = f"<@{user_id}>\n{text}"
            try:
                await channel.send(view=card(EmbedFactory(guild.id, lang).primary(heading, text), view), silent=True, allowed_mentions=QUIET)
            except discord.HTTPException as exc:
                logger.info("Achievement not shown in guild %s: %s", guild.id, exc)

    async def people_songs(self, data: Dict[str, Any], now: Optional[datetime] = None) -> Dict[str, int]:
        """Songs of some people in this month over all servers. Who has not agreed to be counted is left out."""
        stats = self.bot.panel.stats
        now = now or datetime.now(timezone.utc)
        # The month begins with the evening of its first day, in the time zone of the server.
        months: Dict[str, str] = {}
        songs: Dict[str, int] = {}
        ids = data.get("ids")
        for user_id in (str(entry) for entry in (ids if isinstance(ids, list) else [])[:2000]):
            if not user_id.isdigit() or not await stats._redis.hexists(CONSENT, user_id):
                continue
            total = 0
            for key in await stats._redis.smembers(stats._index(int(user_id))):
                guild_id, _, month = key.removeprefix("panel:stats:").partition(":people:m:")
                if not month:
                    continue
                if guild_id not in months:
                    months[guild_id] = evening_of(now, await stats.zone(int(guild_id)))[0].isoformat()[:7]
                if month == months[guild_id]:
                    total += int(await stats._redis.hget(key, user_id) or 0)
            songs[user_id] = total
        return songs

    async def my_favorites(self, data: Dict[str, Any]) -> List[Dict[str, str]]:
        """The newest favourite songs, to pick some for the own profile."""
        user_id = self.bot.panel._user_id(data.get("actorId"))
        entries = await self.bot.favorites.all(user_id) if user_id else []
        return [{"title": str(entry["info"].get("title") or ""), "artist": str(entry["info"].get("author") or "")} for entry in entries[:100]]
