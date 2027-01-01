"""Statistics about what a server listens to, kept as sums.

For every day and every month there is one hash with counters: songs, time, hours, titles and artists.
It holds nobody's ID. Who has agreed with ``/privacy stats on`` is counted by name in a separate hash,
which an index per person makes deletable at once. See docs/statistics_and_privacy.md.
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, Tuple

from src.services.guild_options_service import GuildOptions, zone_of
from src.services.listening_stats.common import DAY_SECONDS, KEEP_DAYS
from src.services.listening_stats.counting import Counting
from src.services.listening_stats.forgetting import Forgetting
from src.services.listening_stats.reading import Reading

KEPT_TITLES = 200

class ListeningStats(Counting, Reading, Forgetting):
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
