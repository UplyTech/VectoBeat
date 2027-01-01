"""Days and months of the statistics."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, List, Tuple

from src.services.listening_stats.common import DAY_STARTS


def evening_of(moment: datetime, zone: Any) -> Tuple[date, int, int]:
    """Return the day the evening began, its weekday and the hour on the clock."""
    local = moment.astimezone(zone).replace(tzinfo=None)
    day = (local - DAY_STARTS).date()
    return day, day.weekday(), local.hour


def months_back(day: date, count: int) -> List[str]:
    """Return the last ``count`` months up to the one of ``day``, oldest first."""
    total = day.year * 12 + day.month - 1
    return [f"{number // 12:04d}-{number % 12 + 1:02d}" for number in range(total - count + 1, total + 1)]
