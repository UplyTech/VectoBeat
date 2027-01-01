"""Deletes and anonymises."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from typing import Any, Callable, Dict

from redis import WatchError

from src.services.favorites_service import favorites_key
from src.services.greeting_service import GAME_CONSENT, greeting_key
from src.services.listening_stats.common import CONSENT, KEEP_AFTER_LEAVING, NAMED_FOR
from src.services.panel_errors import PanelError
from src.utils.part import Part


class Forgetting(Part):
    """Deletes and anonymises."""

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
