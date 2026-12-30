"""The moods, the same as on the website (frontend/lib/welcome.ts), and which of them suits the time of day."""

from __future__ import annotations

import random
from datetime import datetime
from typing import Any, Dict, List, Tuple

from src.services.bot_options import option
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


async def mood_songs(bot: Any, guild: Any, mood: str) -> List[Any]:
    """Return a mix of songs for a mood, in any order."""
    queries = [*MOODS[mood]]
    if await option(bot, guild.id, "streamerMode"):
        queries = [f"NoCopyrightSounds {query}" for query in queries]
    songs = await bot.panel._starter_songs(guild, queries)
    random.shuffle(songs)  # NOSONAR: order of songs, not a secret
    return songs
