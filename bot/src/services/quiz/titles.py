"""Which songs are fit for the quiz."""

from __future__ import annotations

import re
from typing import Any, Dict, List

EXTRAS = re.compile(r"\s*[(\[][^)\]]*\b(?:official|video|audio|lyrics?|visuali[sz]er|hd|hq|4k|remaster(?:ed)?)\b[^)\]]*[)\]]", re.IGNORECASE)

def tidy_title(title: Any) -> str:
    """Leave out "(Official Video)" and the like."""
    text = str(title or "")
    return " ".join(EXTRAS.sub("", text).split()) or text


def playable(tracks: List[Any]) -> List[Any]:
    """Return songs with different titles that have a length."""
    found: Dict[str, Any] = {}
    for track in tracks:
        if not getattr(track, "is_stream", False) and int(track.duration or 0) >= 60_000:
            found.setdefault(tidy_title(track.title).lower(), track)
    return list(found.values())
