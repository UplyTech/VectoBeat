"""The settings a server starts with."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Set, Union

from src.services.bot_options import BOT_DEFAULTS

SettingValue = Union[str, int, bool, List[str], None]
# The orange of VectoBeat. Until it became the standard, every server got a pink that nobody had chosen.
BRAND_COLOR = "#FF8A1E"
OLD_STANDARD_COLOR = "#FF4D6D"

def accent_of(settings: Dict[str, Any]) -> str:
    """Return the colour of a server. The old standard counts as none."""
    chosen = str(settings.get("brandingAccentColor") or "").strip()
    return BRAND_COLOR if not chosen or chosen.upper() == OLD_STANDARD_COLOR else chosen

DEFAULT_SERVER_SETTINGS: Dict[str, SettingValue] = {
    "multiSourceStreaming": False,
    "sourceAccessLevel": "core",
    "playbackQuality": "standard",
    "autoCrossfade": False,
    "lavalinkRegion": "auto",
    "queueLimit": 100,
    "collaborativeQueue": True,
    "skipMode": "auto",
    "addMode": "auto",
    "sortMode": "auto",
    "maxSongMinutes": 0,
    "songsPerPerson": 0,
    "memberAccess": "none",
    "playlistSync": False,
    "analyticsMode": "basic",
    "aiRecommendations": False,
    "exportWebhooks": False,
    "automationLevel": "off",
    "automationWindow": "",
    "webhookEvents": [],
    "moderatorAlerts": True,
    "incidentEscalation": False,
    "priorityCare": False,
    "whiteLabelBranding": False,
    "compliancePack": False,
    "prefixEnabled": True,
    "customPrefix": "!",
    "brandingAccentColor": BRAND_COLOR,
    "apiTokens": [],
    "customDomain": "",
    "customDomainStatus": "unconfigured",
    "customDomainDnsRecord": "",
    "customDomainVerifiedAt": None,
    "customDomainTlsStatus": "pending",
    "assetPackUrl": "",
    "mailFromAddress": "",
    **BOT_DEFAULTS,
}
# "auto" keeps the rule from before the setting: DJ roles decide, and without one everyone may skip.
SKIP_MODES = ("auto", "everyone", "vote", "dj")
SOURCE_ACCESS_POLICIES: Dict[str, Optional[Set[str]]] = {
    "core": {
        "youtube",
        "youtubemusic",
        "soundcloud",
        "spotify",
        "deezer",
    },
    "extended": {
        "youtube",
        "youtubemusic",
        "soundcloud",
        "spotify",
        "deezer",
        "bandcamp",
        "applemusic",
        "vimeo",
        "mixcloud",
        "twitch",
        "amazonmusic",
        "tidal",
        "napster",
        "beatport",
        "audius",
    },
    "unlimited": None,
}
