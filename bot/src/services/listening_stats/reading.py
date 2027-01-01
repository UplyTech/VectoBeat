"""Reads the statistics."""

from __future__ import annotations

import json
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, Iterable, List, Optional, Tuple

import discord

from src.services.favorites_service import favorites_key
from src.services.listening_stats.common import CONSENT, PERIODS, SPLIT
from src.services.listening_stats.months import evening_of, months_back
from src.services.panel_errors import PanelError
from src.utils.part import Part


class Reading(Part):
    """Reads the statistics."""

    # ------------------------------------------------------------------ reading
    async def merged(self, guild_id: int, buckets: Iterable[str]) -> Tuple[Counter[str], List[Counter[str]], Optional[Dict[str, Any]]]:
        """Return the sum of some buckets, each of them on its own, and the very first song."""
        total: Counter[str] = Counter()
        single = []
        first = None
        for bucket in buckets:
            stored = await self._redis.hgetall(self._key(guild_id, bucket))
            opening = stored.pop("first", None)
            if opening and first is None:
                first = json.loads(opening)
            counts = Counter({field: int(value) for field, value in stored.items()})
            total.update(counts)
            single.append(counts)
        return total, single, first

    async def top(self, guild_id: int, total: Counter[str], limit: int) -> List[Dict[str, Any]]:
        songs = Counter({field[2:]: plays for field, plays in total.items() if field.startswith("s:")}).most_common(limit)
        result = []
        for name, plays in songs:
            title, _, author = name.partition(SPLIT)
            extra = await self._redis.hget(self._key(guild_id, "songs"), name)
            result.append({"title": title, "author": author, "plays": plays, **(json.loads(extra) if extra else {"artworkUrl": None, "uri": None})})
        return result

    @staticmethod
    def artists(total: Counter[str], limit: int) -> List[Dict[str, Any]]:
        found = Counter({field[2:]: plays for field, plays in total.items() if field.startswith("a:")})
        return [{"name": name, "plays": plays} for name, plays in found.most_common(limit)]

    @staticmethod
    def hours(total: Counter[str]) -> List[List[int]]:
        """Return songs per weekday, Monday first, and hour. The night belongs to the evening before."""
        return [[total[f"h:{weekday}:{hour}"] for hour in range(24)] for weekday in range(7)]

    async def _people(self, guild: discord.Guild, buckets: Iterable[str]) -> List[Dict[str, Any]]:
        """Return who added how many songs, of those who have agreed."""
        songs: Counter[str] = Counter()
        for bucket in buckets:
            songs.update({person: int(count) for person, count in (await self._redis.hgetall(self._key(guild.id, f"people:{bucket}"))).items()})
        agreed = [(person, count) for person, count in songs.most_common(100) if await self._redis.hexists(CONSENT, person)]
        names = await self.panel._look_up(guild, [int(person) for person, _count in agreed])
        return [
            {"id": person, "name": names[int(person)]["name"], "avatar": names[int(person)]["avatar"], "songs": count}
            for person, count in agreed if names.get(int(person), {}).get("name")
        ]

    async def months(self, guild_id: int, today: date) -> List[str]:
        """Return every month from the first song up to today, oldest first."""
        since = await self._redis.get(self._key(guild_id, "since"))
        if not since:
            return []
        begun = evening_of(datetime.fromisoformat(since), await self.zone(guild_id))[0]
        return months_back(today, max(1, (today.year - begun.year) * 12 + today.month - begun.month + 1))

    async def summary(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        period = str(data.get("period") or "month")
        if period not in PERIODS:
            raise PanelError("invalid_mode", 400)
        zone = await self.zone(guild.id)
        since = await self._begin(guild.id, zone)
        today = evening_of(datetime.now(timezone.utc), zone)[0]
        begun = evening_of(datetime.fromisoformat(since), zone)[0]
        before: List[str] = []
        if period in ("week", "month"):
            length = 7 if period == "week" else 30
            days = [today - timedelta(days=offset) for offset in range(length * 2 - 1, -1, -1)]
            names = [day.isoformat() for day in days]
            before, buckets = ([f"d:{name}" for name in half] for half in (names[:length], names[length:]))
            comparable = begun <= days[0]
        else:
            months = months_back(today, 12) if period == "year" else await self.months(guild.id, today)
            buckets = [f"m:{month}" for month in months]
            before = [f"m:{month}" for month in months_back(today, 24)[:12]] if period == "year" else []
            comparable = bool(before) and begun <= date.fromisoformat(f"{before[0][2:]}-01")
        total, single, _first = await self.merged(guild.id, buckets)
        earlier = (await self.merged(guild.id, before))[0] if comparable else None
        people = await self._people(guild, buckets)
        own = self.panel._user_id(data.get("actorId"))
        return {
            "period": period,
            "since": since,
            "timezone": str(zone),
            "songs": total["n"],
            "ms": total["ms"],
            "top": await self.top(guild.id, total, 8),
            "artists": self.artists(total, 5),
            "hours": self.hours(total),
            "series": [{"at": bucket[2:], "songs": counts["n"], "ms": counts["ms"]} for bucket, counts in zip(buckets, single)],
            "previous": {"songs": earlier["n"], "ms": earlier["ms"]} if earlier is not None else None,
            "people": people[:10],
            "autoplay": total["auto"],
            "someone": max(0, total["n"] - total["auto"] - sum(person["songs"] for person in people)),
            "me": {"on": bool(await self._redis.hexists(CONSENT, str(own)))},
        }

    # ------------------------------------------------------------------ own data
    async def person(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Return the choice of a person and what is stored under their ID."""
        user_id = self.panel._user_id(data.get("actorId"))
        since = await self._redis.hget(CONSENT, str(user_id))
        servers: Counter[int] = Counter()
        for key in await self._redis.smembers(self._index(user_id)):
            guild_id, _, bucket = key.removeprefix("panel:stats:").partition(":")
            if bucket.startswith("people:m:"):
                servers[int(guild_id)] += int(await self._redis.hget(key, str(user_id)) or 0)
        known = [(self.bot.get_guild(guild_id), songs) for guild_id, songs in servers.most_common()]
        return {
            "on": since is not None,
            "since": since,
            "songs": sum(servers.values()),
            "favorites": int(await self._redis.hlen(favorites_key(user_id))),
            "servers": [{"name": guild.name if guild else None, "songs": songs} for guild, songs in known if songs],
        }
