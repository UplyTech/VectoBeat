"""Which songs a server does not want: its block list, songs marked as explicit, and in streamer mode
everything that is not free music.

EXPLICIT: Lavalink passes on no age rating. Only songs whose title says "explicit" can be recognised.

FREE MUSIC, checked on 2026-12-26:

* NoCopyrightSounds: independent creators may use the songs in their own streams on Twitch and YouTube,
  with credit in the description. https://ncs.io/usage-policy
* Kevin MacLeod: CC BY 4.0, credit in the profile, on screen or spoken.
  https://incompetech.com/music/royalty-free/twitchFAQ.html
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional
from urllib.parse import urlparse

import aiohttp

from src.utils.i18n import mark, t, tn
from src.utils.tracks import source_name

logger = logging.getLogger("VectoBeat.SongFilter")

EXPLICIT = re.compile(r"[(\[][^)\]]*\b(?:explicit|uncensored)\b[^)\]]*[)\]]|\bexplicit (?:version|lyrics|audio)\b|🅴", re.IGNORECASE)
MAX_WORDS = 200
NCS = "NoCopyrightSounds"
NCS_HANDLE = "nocopyrightsounds"
MACLEOD_HOSTS = ("incompetech.com", "www.incompetech.com")
CHECK_SECONDS = 4
CHECKED_LIMIT = 5000

MSG_EXPLICIT = mark("Songs marked as explicit are blocked here.")
MSG_BLOCKED = mark("This song is on the block list of this server.")
MSG_NOT_FREE = mark("Streamer mode is on, only free music from NoCopyrightSounds and incompetech.com plays here.")

_checked: Dict[str, bool] = {}


@dataclass
class Filtered:
    """The songs that are left, and how many were taken out for which reason."""

    tracks: List[Any] = field(default_factory=list)
    explicit: int = 0
    blocked: int = 0
    not_free: int = 0

    @property
    def reason(self) -> Optional[str]:
        """Return the sentence for the user, or None if nothing was taken out."""
        if self.not_free:
            return MSG_NOT_FREE
        if self.blocked:
            return MSG_BLOCKED
        return MSG_EXPLICIT if self.explicit else None

    def note(self, lang: str) -> Optional[str]:
        """Say how many songs of a list are missing and why."""
        if self.reason is None:
            return None
        count = self.explicit + self.blocked + self.not_free
        why = t("The block list of this server applies.", lang) if self.reason == MSG_BLOCKED else t(self.reason, lang)
        return f"{tn('{count} song was left out.', '{count} songs were left out.', count, lang)} {why}"


def is_explicit(title: Any) -> bool:
    return bool(EXPLICIT.search(str(title or "")))


def _block_list(raw: Any) -> Optional[re.Pattern[str]]:
    """Titles and artists, separated by commas or lines. A single letter would block far too much."""
    words = [word.strip() for word in re.split(r"[,;\n]", str(raw or ""))]
    words = [re.escape(word) for word in words if len(word) > 1][:MAX_WORDS]
    return re.compile(rf"(?<!\w)(?:{'|'.join(words)})(?!\w)", re.IGNORECASE) if words else None


async def check(settings: Dict[str, Any], tracks: Iterable[Any]) -> Filtered:
    """Take out what the settings of the server do not allow."""
    words = _block_list(settings.get("blockedSongs"))
    no_explicit = settings.get("blockExplicit") is True
    only_free = settings.get("streamerMode") is True
    result = Filtered()
    for track in tracks:
        if only_free and not await is_free(track):
            result.not_free += 1
        elif words and (words.search(str(track.title or "")) or words.search(str(track.author or ""))):
            result.blocked += 1
        elif no_explicit and is_explicit(track.title):
            result.explicit += 1
        else:
            result.tracks.append(track)
    return result


# ---------------------------------------------------------------------- free music
async def _channel_of(uri: str) -> str:
    """Ask YouTube for the address of the channel. The name of a channel can be copied, its address cannot."""
    timeout = aiohttp.ClientTimeout(total=CHECK_SECONDS)
    async with aiohttp.ClientSession(timeout=timeout) as session:
        async with session.get("https://www.youtube.com/oembed", params={"url": uri, "format": "json"}) as response:
            response.raise_for_status()
            return str((await response.json()).get("author_url") or "")


async def is_free(track: Any) -> bool:
    """Return whether a song comes from one of the checked sources. If in doubt, it does not."""
    parsed = urlparse(str(getattr(track, "uri", None) or ""))
    source = source_name(track)
    if source == "http":
        return parsed.scheme == "https" and parsed.hostname in MACLEOD_HOSTS
    if source == "soundcloud":
        return parsed.path.lower().startswith(f"/{NCS_HANDLE}/")
    if source not in ("youtube", "youtubemusic") or track.author != NCS:
        return False
    if track.identifier not in _checked:
        try:
            channel = await _channel_of(track.uri)
        except Exception as exc:
            logger.warning("Could not check whose song this is: %r", exc)
            return False
        if len(_checked) >= CHECKED_LIMIT:
            _checked.clear()
        _checked[track.identifier] = urlparse(channel).path.strip("/@").lower() == NCS_HANDLE
    return _checked[track.identifier]


def credit(track: Any) -> Optional[str]:
    """Return the line that belongs into the description of a stream."""
    uri = str(getattr(track, "uri", None) or "")
    if source_name(track) == "http" and urlparse(uri).hostname in MACLEOD_HOSTS:
        return f"\"{track.title}\" Kevin MacLeod (incompetech.com), CC BY 4.0"
    if track.author == NCS or f"/{NCS_HANDLE}/" in uri.lower():
        return f"Song: {track.title}\nMusic provided by {NCS}\n{uri}"
    return None
