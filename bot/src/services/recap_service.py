"""The look back at a month, and at the whole year in December.

The pictures are drawn in the browser. This service works out what is on them, and on the first of a
month it tells the server that a new one is there, if the server has switched that on.
"""

from __future__ import annotations

import logging
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import discord

from src.services.guild_options_service import GuildOptions, zone_of
from src.services.listening_stats_service import ListeningStats, evening_of, months_back
from src.services.panel_errors import PanelError
from src.utils.cards import card, CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, mark, t, tn

WEBSITE = "https://vectobeat.uplytech.de"
MONTHS = (
    mark("January"), mark("February"), mark("March"), mark("April"), mark("May"), mark("June"), mark("July"),
    mark("August"), mark("September"), mark("October"), mark("November"), mark("December"),
)
YEAR_FROM_MONTH = 12
# The message comes at noon. If the bot is away then, it still comes until the evening.
POST_HOURS = range(12, 22)
POST_FROM_SONGS = 5
MARKER_SECONDS = 40 * 24 * 3600


class RecapService:
    def __init__(self, panel: Any, stats: ListeningStats) -> None:
        self.panel = panel
        self.bot = panel.bot
        self.stats = stats
        self.logger = logging.getLogger("VectoBeat.Recap")
        self._closed: Dict[int, str] = {}
        self.actions = {"recap": self.show, "recap-options": self.save_options}

    @property
    def options(self) -> GuildOptions:
        return GuildOptions(self.panel._redis)

    # ------------------------------------------------------------------ what is on the pictures
    async def _available(self, guild_id: int, today: Any) -> List[Dict[str, Any]]:
        """Return the months with songs, newest first, and in front of them the years that can be looked at."""
        months = []
        for month in await self.stats.months(guild_id, today):
            songs = int(await self.panel._redis.hget(self.stats._key(guild_id, f"m:{month}"), "n") or 0)
            if songs:
                months.append({"key": month, "songs": songs, "running": month == today.isoformat()[:7]})
        years = sorted({entry["key"][:4] for entry in months}, reverse=True)
        big = [
            {"key": year, "songs": sum(entry["songs"] for entry in months if entry["key"][:4] == year), "running": year == str(today.year)}
            for year in years if year != str(today.year) or today.month >= YEAR_FROM_MONTH
        ]
        return big + months[::-1]

    async def build(self, guild_id: int, key: str) -> Optional[Dict[str, Any]]:
        """Return the numbers of a month (``2026-11``) or year (``2026``), or None if nothing ran."""
        is_year = len(key) == 4
        months = [f"{key}-{month:02d}" for month in range(1, 13)] if is_year else [key]
        total, single, first = await self.stats.merged(guild_id, [f"m:{month}" for month in months])
        if not total["n"]:
            return None
        weekday, hour = max(
            ((weekday, hour) for weekday in range(7) for hour in range(24)), key=lambda slot: total[f"h:{slot[0]}:{slot[1]}"]
        )
        evenings = {
            f"{month}-{int(field[2:]):02d}": count
            for month, counts in zip(months, single) for field, count in counts.items() if field.startswith("d:") and count
        }
        longest = max(evenings, key=lambda day: evenings[day])
        return {
            "key": key,
            "songs": total["n"],
            "ms": total["ms"],
            "evenings": len(evenings),
            "first": first,
            "top": await self.stats.top(guild_id, total, 10 if is_year else 5),
            "artists": self.stats.artists(total, 3),
            "loudest": {"weekday": weekday, "hour": hour, "songs": total[f"h:{weekday}:{hour}"]},
            "longest": {"day": longest, "songs": evenings[longest]},
            "months": [counts["n"] for counts in single] if is_year else None,
        }

    async def show(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        zone = await self.stats.zone(guild.id)
        since = await self.stats._begin(guild.id, zone)
        today = evening_of(datetime.now(timezone.utc), zone)[0]
        available = await self._available(guild.id, today)
        key = str(data.get("key") or "")
        if key and not re.fullmatch(r"\d{4}(-\d{2})?", key):
            raise PanelError("invalid_value", 400)
        if not any(entry["key"] == key for entry in available):
            key = available[0]["key"] if available else ""
        return {
            "available": available,
            "since": since,
            "recap": await self.build(guild.id, key) if key else None,
            "options": (await self.options.get(guild.id))["recap"],
            "textChannels": self.panel.text_channels(guild),
        }

    async def save_options(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        channel_id = str(data.get("channelId") or "") or None
        if data.get("on"):
            self.panel.check_text_channel(guild, channel_id)
        return (await self.options.save(guild.id, recap={"on": bool(data.get("on")), "channelId": channel_id}))["recap"]

    # ------------------------------------------------------------------ first of the month
    async def run(self, guild: discord.Guild, now: datetime) -> bool:
        """On the first: tidy up the finished month and post the message. Returns whether it was posted."""
        options = await self.options.get(guild.id)
        local = now.astimezone(zone_of(options["timezone"]))
        if local.day != 1 or local.hour not in POST_HOURS:
            return False
        month = months_back(local.date(), 2)[0]
        redis = self.panel._redis
        if self._closed.get(guild.id) != month:
            self._closed[guild.id] = month
            if await redis.set(f"panel:month-closed:{guild.id}:{month}", "1", nx=True, ex=MARKER_SECONDS):
                await self.stats.close_month(guild.id, month)
        if not options["recap"]["on"]:
            return False
        # In December the year takes the place of November.
        key = str(local.year) if local.month == YEAR_FROM_MONTH else month
        recap = await self.build(guild.id, key)
        if recap is None or recap["songs"] < POST_FROM_SONGS:
            return False
        if not await redis.set(f"panel:recap-posted:{guild.id}:{key}", "1", nx=True, ex=MARKER_SECONDS):
            return False
        embed, view = self.message(guild, recap)
        return await self.panel.write(guild, options["recap"]["channelId"], view=card(embed, view))

    def message(self, guild: discord.Guild, recap: Dict[str, Any]) -> tuple[discord.Embed, discord.ui.View]:
        lang = guild_language(self.bot, guild)
        key = recap["key"]
        if len(key) == 4:
            title = t("Your {year} in music", lang, year=key)
        else:
            title = t("Your {month} in music", lang, month=t(MONTHS[int(key[5:]) - 1], lang))
        evenings = tn("{count} evening", "{count} evenings", recap["evenings"], lang)
        songs = tn("{count} song", "{count} songs", recap["songs"], lang)
        text = t(
            "{songs} on {evenings}. You played **{title}** the most. The pictures to look through and share are in the Control Panel.",
            lang, songs=songs, evenings=evenings, title=discord.utils.escape_markdown(recap["top"][0]["title"]),
        )
        view = CardView()
        link = f"{WEBSITE}/control-panel?guild={guild.id}&view=share&recap={key}"
        view.add_item(discord.ui.Button(style=discord.ButtonStyle.link, url=link, label=t("Look at the recap", lang)))
        return EmbedFactory(guild.id, lang).primary(title, text), view
