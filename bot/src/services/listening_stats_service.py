"""Statistics about what a server listens to, kept as sums.

For every day and every month there is one hash with counters: songs, time, hours, titles and artists.
It holds nobody's ID. Who has agreed with ``/privacy stats on`` is counted by name in a separate hash,
which an index per person makes deletable at once. See docs/statistics_and_privacy.md.
"""

from __future__ import annotations

import json
import logging
import time
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from typing import Any, Callable, Dict, Iterable, List, Optional, Tuple

import discord
from redis import WatchError

from src.services import seats
from src.services.guild_options_service import GuildOptions, zone_of
from src.services.favorites_service import favorites_key
from src.services.greeting_service import GAME_CONSENT, greeting_key
from src.services.panel_errors import PanelError

# Songs until six in the morning belong to the evening before.
DAY_STARTS = timedelta(hours=6)
DAY_SECONDS = 24 * 3600
# Twice 30 days, to compare a month with the one before.
KEEP_DAYS = 65 * DAY_SECONDS
KEEP_PEOPLE = 400 * DAY_SECONDS
KEEP_AFTER_LEAVING = 30 * DAY_SECONDS
KEPT_TITLES = 200
# That long the history says who added a song. After that only of people who have agreed.
NAMED_FOR = timedelta(hours=24)
# Longer than this counts as a radio stream that somebody left running.
LONGEST_SONG_MS = 6 * 3600 * 1000
PERIODS = ("week", "month", "year", "all")
CONSENT = "panel:stats-consent"
SPLIT = "\x1f"


def evening_of(moment: datetime, zone: Any) -> Tuple[date, int, int]:
    """Return the day the evening began, its weekday and the hour on the clock."""
    local = moment.astimezone(zone).replace(tzinfo=None)
    day = (local - DAY_STARTS).date()
    return day, day.weekday(), local.hour


def months_back(day: date, count: int) -> List[str]:
    """Return the last ``count`` months up to the one of ``day``, oldest first."""
    total = day.year * 12 + day.month - 1
    return [f"{number // 12:04d}-{number % 12 + 1:02d}" for number in range(total - count + 1, total + 1)]


class ListeningStats:
    """Count songs and answer questions about them."""

    def __init__(self, panel: Any) -> None:
        self.panel = panel
        self.bot = panel.bot
        self.logger = logging.getLogger("VectoBeat.Stats")
        self._running: Dict[Any, Tuple[float, int, date]] = {}
        self.actions = {"stats": self.summary}
        # These concern a person and not a server.
        self.personal = {"me-stats": self.person, "me-stats-set": self.choose, "me-stats-delete": self.forget}

    @property
    def _redis(self) -> Any:
        return self.panel._redis

    @staticmethod
    def _key(guild_id: int, bucket: str) -> str:
        return f"panel:stats:{guild_id}:{bucket}"

    @staticmethod
    def _index(user_id: int) -> str:
        return f"panel:stats-person:{user_id}"

    async def zone(self, guild_id: int) -> Any:
        return zone_of((await GuildOptions(self._redis).get(guild_id))["timezone"])

    # ------------------------------------------------------------------ counting
    @staticmethod
    def _buckets(day: date) -> Tuple[str, str]:
        return f"d:{day.isoformat()}", f"m:{day.isoformat()[:7]}"

    def _count(self, pipe: Any, guild_id: int, song: Dict[str, Any], when: Tuple[date, int, int], played_at: str) -> None:
        day, weekday, hour = when
        name = f"{song['title']}{SPLIT}{song['author']}"
        for bucket in self._buckets(day):
            key = self._key(guild_id, bucket)
            pipe.hincrby(key, "n", 1)
            pipe.hincrby(key, f"h:{weekday}:{hour}", 1)
            pipe.hincrby(key, f"s:{name}", 1)
            if song["author"]:
                pipe.hincrby(key, f"a:{song['author']}", 1)
            if not song.get("requester"):
                pipe.hincrby(key, "auto", 1)
        day_key, month_key = (self._key(guild_id, bucket) for bucket in self._buckets(day))
        pipe.expire(day_key, KEEP_DAYS)
        pipe.hincrby(month_key, f"d:{day.day}", 1)
        pipe.hsetnx(month_key, "first", json.dumps({"title": song["title"], "author": song["author"], "playedAt": played_at}))
        pipe.hset(self._key(guild_id, "songs"), name, json.dumps({"artworkUrl": song.get("artworkUrl"), "uri": song.get("uri")}))

    def _add_time(self, pipe: Any, guild_id: int, day: date, ms: int) -> None:
        for bucket in self._buckets(day):
            pipe.hincrby(self._key(guild_id, bucket), "ms", max(0, min(ms, LONGEST_SONG_MS)))

    async def _begin(self, guild_id: int, zone: Any) -> str:
        """Return since when there are numbers. The first time, the songs still in the history are counted, without people."""
        key = self._key(guild_id, "since")
        since = await self._redis.get(key)
        if since:
            return since
        history = list(reversed(await self.panel.stored_history(guild_id)))
        since = history[0]["playedAt"] if history else datetime.now(timezone.utc).isoformat()
        if not await self._redis.set(key, since, nx=True):
            return await self._redis.get(key)
        pipe = self._redis.pipeline(transaction=True)
        for song in history:
            when = evening_of(datetime.fromisoformat(song["playedAt"]), zone)
            self._count(pipe, guild_id, song, when, song["playedAt"])
            self._add_time(pipe, guild_id, when[0], int(song.get("duration") or 0))
        if history:
            await pipe.execute()
        return since

    async def started(self, guild_id: int, song: Dict[str, Any], now: Optional[datetime] = None, *, again: bool = False) -> None:
        """Count a song that has just begun. With ``again`` it is the rest of a song, and only its time counts."""
        now = now or datetime.now(timezone.utc)
        await self.ended(guild_id)
        zone = await self.zone(guild_id)
        await self._begin(guild_id, zone)
        when = evening_of(now, zone)
        if again:
            self._running[seats.place(guild_id)] = (time.monotonic(), int(song.get("duration") or 0), when[0])
            return
        person = self.panel._user_id(song.get("requester"))
        song = {**song, "requester": person if person and person != self.bot.user.id else None}
        consent = bool(song["requester"]) and await self._redis.hexists(CONSENT, str(person))
        pipe = self._redis.pipeline(transaction=True)
        self._count(pipe, guild_id, song, when, now.isoformat())
        if consent:
            for bucket, seconds in zip(self._buckets(when[0]), (KEEP_DAYS, KEEP_PEOPLE)):
                key = self._key(guild_id, f"people:{bucket}")
                pipe.hincrby(key, str(person), 1)
                pipe.expire(key, seconds)
                pipe.sadd(self._index(person), key)
            pipe.expire(self._index(person), KEEP_PEOPLE)
        await pipe.execute()
        self._running[seats.place(guild_id)] = (time.monotonic(), int(song.get("duration") or 0), when[0])

    async def ended(self, guild_id: int) -> None:
        """Add how long the last song really ran."""
        running = self._running.pop(seats.place(guild_id), None)
        if running is None:
            return
        began, duration, day = running
        pipe = self._redis.pipeline(transaction=True)
        self._add_time(pipe, guild_id, day, min(int((time.monotonic() - began) * 1000), duration))
        await pipe.execute()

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

    async def _remove_counts(self, user_id: int) -> None:
        await self._redis.hdel(CONSENT, str(user_id))
        for key in await self._redis.smembers(self._index(user_id)):
            await self._redis.hdel(key, str(user_id))
        await self._redis.delete(self._index(user_id))

    def _tell_website(self, user_id: int) -> None:
        """Achievements that came from these counts go too."""
        if community := getattr(self.bot, "community", None):
            community.forget_music(user_id)

    async def choose(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Switch the own statistics on or off. Off also deletes what was counted until now."""
        user_id = self.panel._user_id(data.get("actorId"))
        if not user_id:
            raise PanelError("invalid_value", 400)
        if data.get("on") is True:
            await self._redis.hsetnx(CONSENT, str(user_id), datetime.now(timezone.utc).isoformat())
        else:
            await self._remove_counts(user_id)
            self._tell_website(user_id)
        return await self.person(data)

    async def forget(self, data: Dict[str, Any]) -> Dict[str, Any]:
        """Delete the own counts, favourites and greeting, and take the own ID out of the song history of every server."""
        user_id = self.panel._user_id(data.get("actorId"))
        if not user_id:
            raise PanelError("invalid_value", 400)
        await self._remove_counts(user_id)
        self._tell_website(user_id)
        await self._redis.delete(favorites_key(user_id), greeting_key(user_id))
        await self._redis.hdel(GAME_CONSENT, str(user_id))
        async for key in self._redis.scan_iter("panel:history:*", count=500):
            await self._anonymise(key, lambda entry: str(entry["requester"]) == str(user_id))
        return await self.person(data)

    async def forget_requesters(self, guild_id: int, now: datetime, keep: timedelta = NAMED_FOR) -> None:
        """Take everyone out of older songs in the history who has not agreed to statistics about them."""
        until = (now - keep).isoformat()
        agreed = set(await self._redis.hkeys(CONSENT))
        await self._anonymise(f"panel:history:{guild_id}", lambda entry: entry["playedAt"] <= until and str(entry["requester"]) not in agreed)

    async def _anonymise(self, key: str, goes: Callable[[Dict[str, Any]], bool]) -> None:
        async with self._redis.pipeline(transaction=True) as pipe:
            for _attempt in range(20):
                await pipe.watch(key)
                rows = await pipe.lrange(key, 0, -1)
                entries = [json.loads(row) for row in rows]
                places = [place for place, entry in enumerate(entries) if entry.get("requester") and goes(entry)]
                if not places:
                    return
                pipe.multi()
                for place in places:
                    pipe.lset(key, place, json.dumps({**entries[place], "requester": None}))
                try:
                    await pipe.execute()
                    return
                except WatchError:
                    continue
        raise PanelError("storage_unavailable", 503)

    # ------------------------------------------------------------------ keeping it small
    async def close_month(self, guild_id: int, month: str) -> None:
        """Keep the most played titles of a finished month, and only covers of songs that still count."""
        key = self._key(guild_id, f"m:{month}")
        stored = await self._redis.hgetall(key)
        for kind in ("s:", "a:"):
            fields = sorted((field for field in stored if field.startswith(kind)), key=lambda field: -int(stored[field]))
            if fields[KEPT_TITLES:]:
                await self._redis.hdel(key, *fields[KEPT_TITLES:])
        used = set()
        today = datetime.now(timezone.utc).date()
        days = [f"d:{(today - timedelta(days=offset)).isoformat()}" for offset in range(-1, KEEP_DAYS // DAY_SECONDS + 1)]
        for bucket in [*days, *(f"m:{entry}" for entry in await self.months(guild_id, today))]:
            used.update(field[2:] for field in await self._redis.hkeys(self._key(guild_id, bucket)) if field.startswith("s:"))
        unused = [name for name in await self._redis.hkeys(self._key(guild_id, "songs")) if name not in used]
        if unused:
            await self._redis.hdel(self._key(guild_id, "songs"), *unused)

    async def server_left(self, guild_id: int) -> None:
        """Delete everything 30 days after the bot has left, in case it was a mistake."""
        self._running.pop(guild_id, None)
        await self.forget_requesters(guild_id, datetime.now(timezone.utc), timedelta())
        async for key in self._redis.scan_iter(f"panel:stats:{guild_id}:*", count=500):
            await self._redis.expire(key, KEEP_AFTER_LEAVING)
        await self._redis.expire(f"panel:history:{guild_id}", KEEP_AFTER_LEAVING)

    async def server_joined(self, guild_id: int) -> None:
        """Keep the sums again. Days and people have their own end."""
        for name in ("since", "songs", "first-song"):
            await self._redis.persist(self._key(guild_id, name))
        async for key in self._redis.scan_iter(self._key(guild_id, "m:*"), count=500):
            await self._redis.persist(key)
        await self._redis.persist(f"panel:history:{guild_id}")
