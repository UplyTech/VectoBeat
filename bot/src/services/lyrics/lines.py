"""Lines of a song text."""

from __future__ import annotations

import re
from typing import List, Optional, TypedDict

LRC_TAG_PATTERN = re.compile(r"\[(\d+):(\d+)(?:\.(\d+))?\]")

class LyricLine(TypedDict):
    timestamp: int
    text: str


class LyricsResult(TypedDict):
    source: str
    provider_url: Optional[str]
    track: str
    artist: str
    lines: List[LyricLine]
