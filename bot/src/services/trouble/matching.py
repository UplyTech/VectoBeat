"""Finds the same song at another source."""

from __future__ import annotations

import re
from typing import Any, Tuple

from src.services.trouble.common import LENGTH_MS

SOURCES: Tuple[Tuple[str, str], ...] = (
    ("ytmsearch", "youtube"), ("ytsearch", "youtube"), ("scsearch", "soundcloud"), ("dzsearch", "deezer"), ("amsearch", "applemusic"))
# Other recordings of the same title.
VERSIONS = frozenset("live cover remix karaoke instrumental nightcore slowed reverb sped acoustic 8d mashup reaction".split())
FILLERS = frozenset("official video audio music lyrics lyric hd hq 4k feat ft the a remastered remaster visualizer".split())

def _words(text: Any) -> set[str]:
    return set(re.findall(r"\w+", str(text or "").lower()))


def same_song(wanted: Any, other: Any) -> bool:
    """Return whether ``other`` is the same recording, judged by title, artist and length."""
    if abs(int(wanted.duration or 0) - int(other.duration or 0)) > LENGTH_MS:
        return False
    title, artist, found = _words(wanted.title), _words(wanted.author), _words(other.title) | _words(other.author)
    if (title | artist) & VERSIONS != found & VERSIONS:
        return False
    # Many titles are "artist - title", so the artist alone says nothing.
    needed = (title - artist - FILLERS) or title
    return len(needed & found) >= max(1, round(len(needed) * 0.8))
