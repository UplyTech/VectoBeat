"""Values that several files of this folder share."""

from __future__ import annotations

import logging
from typing import Dict, Tuple

logger = logging.getLogger("VectoBeat.Rules")
RULE_LIMIT = 20
# What makes sense together. The same table is in frontend/components/panel/rules.ts.
MATCHES: Dict[str, Tuple[str, ...]] = {
    "join": ("greeting", "playlist", "mood"),
    "empty": ("playlist", "mood"),
    "time": ("quieter", "playlist", "mood"),
    "game": ("mood", "playlist", "quieter"),
}
# A rule that brings music rests for a while, so that whoever stops the music is not annoyed by it.
MUSIC_PAUSE = 30 * 60
START_MINUTES = 2
MARKER_SECONDS = 36 * 3600
GAME_LENGTH = 60
KNOWN_SECONDS = 60

def _key(guild_id: int) -> str:
    return f"panel:rules:{guild_id}"
