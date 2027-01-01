"""Puts the numbers of a month together."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

from src.services.recap.common import YEAR_FROM_MONTH
from src.utils.part import Part


class RecapBuilding(Part):
    """Puts the numbers of a month together."""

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
