"""Helpers for working with Lavalink track metadata."""

from __future__ import annotations

from typing import Any, Dict, Optional, Union, TYPE_CHECKING

import lavalink
from lavalink.errors import InvalidTrack

from src.utils.i18n import mark

if TYPE_CHECKING:
    from lavalink import AudioTrack, DeferredAudioTrack

# What the player repeats, by the mode number Lavalink uses.
LOOP_NAMES = {0: mark("Off"), 1: mark("Song"), 2: mark("Queue")}


def source_name(track: Union["AudioTrack", "DeferredAudioTrack"]) -> str:
    """Return the lower-case source identifier for a Lavalink track."""

    raw = getattr(track, "source_name", None) or getattr(track, "sourceName", None)
    if isinstance(raw, str):
        return raw.lower()
    return "unknown"


def track_payload(track: lavalink.AudioTrack) -> Dict[str, Any]:
    """Return a song in the form Lavalink uses, ready to be stored as JSON."""
    return {
        "encoded": getattr(track, "track", "") or "",
        "info": {
            "identifier": getattr(track, "identifier", ""),
            "isSeekable": bool(getattr(track, "is_seekable", True)),
            "isStream": bool(getattr(track, "is_stream", False)),
            "author": getattr(track, "author", ""),
            "length": getattr(track, "duration", 0),
            "title": getattr(track, "title", "Unknown Title"),
            "uri": getattr(track, "uri", None),
            "sourceName": getattr(track, "source_name", None),
            "artworkUrl": getattr(track, "artwork_url", None),
        },
    }


def track_from_payload(payload: Dict[str, Any], requester: Optional[int] = None) -> Optional[lavalink.AudioTrack]:
    """Return the stored song, or None if the entry is unusable. Older entries have ``track`` instead of ``encoded``."""
    encoded = payload.get("encoded") or payload.get("track")
    if not encoded or not payload.get("info"):
        return None
    info = {"isSeekable": True, "isStream": False, **payload["info"]}
    try:
        return lavalink.AudioTrack({"encoded": encoded, "info": info}, requester=requester or 0)
    except InvalidTrack:
        return None
