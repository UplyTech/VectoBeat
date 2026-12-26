"""What a server has chosen for the features that run by themselves: time zone, night, events and recap.

It is written by the Control Panel and only read by the bot, so it lives next to the schedule in Redis.
"""

from __future__ import annotations

import json
from typing import Any, Dict
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

DEFAULT_ZONE = "Europe/Berlin"
DEFAULTS: Dict[str, Any] = {
    # None: nobody has chosen one yet.
    "timezone": None,
    "night": {"on": False, "from": "22:00", "to": "07:00", "volume": 30},
    "events": {"on": False, "playlist": None},
    "recap": {"on": False, "channelId": None},
}


def zone_of(name: Any) -> ZoneInfo:
    """Return the time zone, or the usual one if the name is empty or unknown."""
    try:
        return ZoneInfo(str(name or DEFAULT_ZONE))
    except (ValueError, ZoneInfoNotFoundError):
        return ZoneInfo(DEFAULT_ZONE)


class GuildOptions:
    """Read and write the options of one server."""

    def __init__(self, redis: Any) -> None:
        self._redis = redis

    @staticmethod
    def _key(guild_id: int) -> str:
        return f"panel:options:{guild_id}"

    async def get(self, guild_id: int) -> Dict[str, Any]:
        stored = {name: json.loads(value) for name, value in (await self._redis.hgetall(self._key(guild_id))).items()}
        return {
            name: {**default, **(stored.get(name) or {})} if isinstance(default, dict) else stored.get(name, default)
            for name, default in DEFAULTS.items()
        }

    async def save(self, guild_id: int, **changes: Any) -> Dict[str, Any]:
        await self._redis.hset(self._key(guild_id), mapping={name: json.dumps(value) for name, value in changes.items()})
        return await self.get(guild_id)
