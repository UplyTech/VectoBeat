"""Counts songs as they play."""

from __future__ import annotations

import json
import time
from datetime import date, datetime, timezone
from typing import Any, Dict, Optional, Tuple

from src.services import seats
from src.services.listening_stats.common import CONSENT, KEEP_DAYS, KEEP_PEOPLE, LONGEST_SONG_MS, SPLIT
from src.services.listening_stats.months import evening_of
from src.utils.part import Part


class Counting(Part):
    """Counts songs as they play."""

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
