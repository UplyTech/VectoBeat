"""The switch for YouTube (Control Panel, Settings, Music). It is off unless ``YOUTUBE_ENABLED`` says otherwise.

While it is off the bot neither searches nor plays there. Searches go to SoundCloud. Songs that are
already in a queue or a playlist stay there and are looked up at another service when it is their turn.
"""

from __future__ import annotations

import os
import re
from typing import Any, Mapping, Optional
from urllib.parse import urlparse

from src.utils.i18n import mark

YOUTUBE = frozenset(("youtube", "youtubemusic"))
# These services hand out titles but no music. Lavalink fetches the music for them from YouTube.
MIRRORED = frozenset(("spotify", "applemusic", "tidal", "amazonmusic"))
_HOSTS = re.compile(r"([\w-]+\.)*(youtube\.com|youtube-nocookie\.com)|youtu\.be", re.IGNORECASE)
_SEARCH = re.compile(r"^ytm?search\d*:", re.IGNORECASE)

LINK_REFUSED = mark("I don't play anything from YouTube at the moment. Just search for the title, or take a link from SoundCloud.")
SONG_LEFT_OUT = mark("I don't play anything from YouTube at the moment, and I found **{title}** nowhere else. On to the next song.")


def youtube_enabled(env: Optional[Mapping[str, str]] = None) -> bool:
    value = (env if env is not None else os.environ).get("YOUTUBE_ENABLED", "")
    return value.strip().lower() in {"true", "1"}


def is_youtube_link(query: str) -> bool:
    try:
        parsed = urlparse(query.strip())
        return parsed.scheme in ("http", "https") and bool(_HOSTS.fullmatch(parsed.hostname or ""))
    except ValueError:
        return False


def refused(query: str) -> bool:
    """Return whether this is a link to YouTube while the switch is off."""
    return not youtube_enabled() and is_youtube_link(query)


def elsewhere(query: str) -> str:
    """Turn a search on YouTube into one on SoundCloud."""
    return _SEARCH.sub("scsearch:", query, count=1)


def _source(track: Any) -> str:
    return str(getattr(track, "source_name", "") or "").lower()


def from_youtube(track: Any) -> bool:
    return _source(track) in YOUTUBE or is_youtube_link(str(getattr(track, "uri", "") or ""))


def needs_replacement(track: Any) -> bool:
    """Return whether the music of this song would come from YouTube although the switch is off."""
    return not youtube_enabled() and (from_youtube(track) or _source(track) in MIRRORED)
