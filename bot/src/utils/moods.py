"""The moods, the same as on the website (frontend/lib/welcome.ts), and which of them suits the time of day."""

from __future__ import annotations

from datetime import datetime
from typing import Dict, Tuple

from src.utils.i18n import mark

MOODS: Dict[str, Tuple[str, ...]] = {
    "party": ("feel good dance pop", "disco funk party", "house party music", "dance hits"),
    "focus": ("lofi study beat", "calm piano instrumental", "ambient instrumental", "soft electronic instrumental"),
    "chill": ("chill indie", "neo soul chill", "acoustic chill", "downtempo electronic"),
    "gaming": ("electro gaming music", "drum and bass", "synthwave instrumental", "epic orchestral music"),
}
MOOD_NAMES = {"party": mark("Party"), "focus": mark("Focus"), "chill": mark("Chill"), "gaming": mark("Gaming")}


def mood_for(local: datetime) -> str:
    """Return the mood for a moment on the clock of the server."""
    hour, day = local.hour, local.weekday()
    night_before_free_day = (day in (4, 5) and hour >= 20) or (day in (5, 6) and hour < 4)
    if night_before_free_day:
        return "party"
    if 8 <= hour < 17 and day < 5:
        return "focus"
    return "gaming" if 17 <= hour < 23 else "chill"
