"""Reads and describes songs of a playlist."""

from __future__ import annotations

import json
import re
import uuid
from typing import Any, Dict, Iterable, Optional, Tuple
from urllib.parse import urlparse

# Service, its hosts and the name of the Lavalink source that can read it.
SERVICES: Tuple[Tuple[str, str, str], ...] = (
    ("spotify", r"(open|play)\.spotify\.com|spotify\.(link|app\.link)", "spotify"),
    ("youtube", r"((www|m|music)\.)?youtube\.com|youtu\.be", "youtube"),
    ("applemusic", r"(geo\.)?(music|itunes)\.apple\.com", "applemusic"),
    ("deezer", r"((www|link)\.)?deezer\.com|deezer\.page\.link", "deezer"),
    ("soundcloud", r"((www|m|on)\.)?soundcloud\.com", "soundcloud"),
    ("tidal", r"((www|listen)\.)?tidal\.com", "tidal"),
    ("bandcamp", r"([\w-]+\.)?bandcamp\.com", "bandcamp"),
    ("amazonmusic", r"music\.amazon\.[a-z.]+", "amazonmusic"),
)

def service_of(url: str) -> Optional[Tuple[str, str]]:
    """Return the service behind a link and its Lavalink source, or None for any other address."""
    parsed = urlparse(url)
    if parsed.scheme not in ("http", "https"):
        return None
    host = (parsed.hostname or "").lower()
    return next(((name, source) for name, hosts, source in SERVICES if re.fullmatch(hosts, host)), None)


def _read(raw: str) -> Dict[str, Any]:
    """Return a stored playlist with an ID for every song. The oldest ones are plain lists."""
    data = json.loads(raw)
    if isinstance(data, list):
        data = {"tracks": data}
    songs = [song for song in data.get("tracks") or [] if isinstance(song, dict) and song.get("info")]
    for song in songs:
        song.setdefault("id", _new_id())
    return {**data, "tracks": songs, "meta": data.get("meta") or {}}


def _new_id() -> str:
    return uuid.uuid4().hex[:12]


def _length(songs: Iterable[Dict[str, Any]]) -> int:
    return sum(int(song["info"].get("length") or 0) for song in songs if not song["info"].get("isStream"))


def _shown(song: Dict[str, Any]) -> Dict[str, Any]:
    info = song["info"]
    return {
        "id": song["id"],
        "title": info.get("title") or "Unknown",
        "author": info.get("author") or "",
        "duration": int(info.get("length") or 0),
        "uri": info.get("uri"),
        "artworkUrl": info.get("artworkUrl"),
        "source": info.get("sourceName"),
        "requester": str(song["requester"]) if song.get("requester") else None,
    }
