"""Sound files that people attach in Discord. They are played from Discord's own server and never stored."""

from __future__ import annotations

from pathlib import PurePosixPath
from typing import Any, Optional
from urllib.parse import urlparse

HOSTS = ("cdn.discordapp.com", "media.discordapp.net")
# What Lavalink can play from a plain link.
ENDINGS = (".mp3", ".flac", ".wav", ".ogg", ".opus", ".m4a", ".aac", ".webm", ".mka")
MAX_BYTES = 100 * 1024 * 1024
MAX_FILES = 10
# Lavalink writes this when a file has no tags.
UNKNOWN = ("unknown title", "unknown artist", "")


def is_sound(attachment: Any) -> bool:
    """Return whether an attachment looks like a song. Other addresses than Discord's are refused."""
    parsed = urlparse(str(attachment.url))
    ending = PurePosixPath(str(attachment.filename).lower()).suffix
    return parsed.scheme == "https" and parsed.hostname in HOSTS and ending in ENDINGS and int(attachment.size) <= MAX_BYTES


async def load(client: Any, attachment: Any) -> Optional[Any]:
    """Return the song in a file, or None if it cannot be played. Without tags the name of the file is the title."""
    result = await client.get_tracks(attachment.url)
    tracks = list(result.tracks or [])
    if not tracks:
        return None
    track = tracks[0]
    if str(track.title or "").strip().lower() in UNKNOWN:
        track.title = PurePosixPath(str(attachment.filename)).stem.replace("_", " ")[:200]
    if str(track.author or "").strip().lower() in UNKNOWN:
        track.author = "–"
    return track
