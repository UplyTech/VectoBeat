"""Values that several files of this folder share."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

HISTORY_LENGTH = 500
LOOP_MODES = {"off": 0, "track": 1, "queue": 2}
# Playlist for a new server, made from a few searches. Long mixes and radio streams are left out.
STARTER_SEARCHES = 6
STARTER_SONGS_PER_SEARCH = 6
STARTER_SONG_MS = (60_000, 12 * 60_000)
STARTER_SECONDS = 8
STARTER_MARK = {"createdBy": "welcome"}
# Suggestions while typing: so many searches per person within so many seconds.
SUGGESTIONS = 6
SEARCHES = 20
SEARCH_SECONDS = 10
ADDING = {"play", "mood", "playlist-load"}
UNDO_SECONDS = 60
# Names and pictures from Discord. The bot itself keeps no members in memory.
PEOPLE_SECONDS = 3
KNOWN_FOR = 3600
UNKNOWN_FOR = 300
PEOPLE_PER_SERVER = 1000
LABELS = ("cover", "logo", "server")
# Gain for the 15 bands from 25 Hz to 16 kHz.
SOUNDS: Dict[str, List[float]] = {
    "bass": [0.25, 0.22, 0.16, 0.08, 0.03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    "voice": [-0.2, -0.2, -0.15, -0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.15, 0.15, 0.1, 0, 0, -0.05],
    "night": [-0.25, -0.25, -0.2, -0.12, -0.06, 0, 0, 0, 0, 0, 0, -0.03, -0.06, -0.1, -0.15],
}

def _track(track: Any) -> Optional[Dict[str, Any]]:
    if track is None:
        return None
    requester = getattr(track, "requester", None)
    return {
        "title": getattr(track, "title", None) or "Unknown",
        "author": getattr(track, "author", None) or "",
        "duration": int(getattr(track, "duration", 0) or 0),
        "uri": getattr(track, "uri", None),
        "artworkUrl": getattr(track, "artwork_url", None),
        "source": getattr(track, "source_name", None),
        "requester": str(requester) if requester else None,
    }
