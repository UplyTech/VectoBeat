"""Reads times of day and finds the next start."""

from __future__ import annotations

from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Dict, Iterator
from zoneinfo import ZoneInfo

from src.services.panel_errors import PanelError

# A start is still made up for if the bot was busy or restarting for this long.
START_WINDOW = timedelta(minutes=2)
EVENT_WINDOW = timedelta(minutes=10)

def clock_time(value: Any) -> str:
    """Return ``HH:MM`` or refuse the value."""
    try:
        return datetime.strptime(str(value), "%H:%M").strftime("%H:%M")
    except ValueError as exc:
        raise PanelError("invalid_time", 400) from exc


def start_of(day: date, clock: str, zone: ZoneInfo) -> datetime:
    """Return when it is ``clock`` on ``day``, in UTC.

    A time that is skipped in spring counts by the clock of before, 02:30 becomes 03:30.
    A time that comes twice in autumn means the first one.
    """
    return datetime.combine(day, time.fromisoformat(clock), zone).astimezone(timezone.utc)


def starts(entry: Dict[str, Any], zone: ZoneInfo, now: datetime) -> Iterator[datetime]:
    """Yield the starts of an entry around ``now``, from yesterday to the day after tomorrow."""
    today = now.astimezone(zone).date()
    for offset in range(-1, 3):
        day = today + timedelta(days=offset)
        if day.weekday() in entry["days"]:
            yield start_of(day, entry["time"], zone)


def is_night(clock: str, begin: str, end: str) -> bool:
    return begin <= clock < end if begin <= end else clock >= begin or clock < end
