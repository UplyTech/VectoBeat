"""Values that several files of this folder share."""

from __future__ import annotations

from src.utils.i18n import mark

try:  # Optional dependency for richer process metrics
    import psutil  # type: ignore
except ImportError:  # pragma: no cover - psutil not installed
    psutil = None
MSG_GUILD_ONLY = mark("This command only works on a server.")
VERIFICATION_LABELS = {
    "none": mark("None"),
    "low": mark("Low"),
    "medium": mark("Medium"),
    "high": mark("High"),
    "highest": mark("Highest"),
}
AGE_LABELS = {
    "default": mark("Not rated"),
    "explicit": mark("Explicit"),
    "safe": mark("Safe"),
    "age_restricted": mark("Adults only"),
}
# Discord reports many more internal features, these are the ones people know.
FEATURE_LABELS = {
    "ANIMATED_BANNER": mark("Animated banner"),
    "ANIMATED_ICON": mark("Animated icon"),
    "BANNER": mark("Banner"),
    "COMMUNITY": mark("Community"),
    "DISCOVERABLE": mark("Listed in server discovery"),
    "FEATURES_HUB": mark("Student hub"),
    "INVITE_SPLASH": mark("Invite background"),
    "MEMBER_VERIFICATION_GATE_ENABLED": mark("Rules screening"),
    "NEWS": mark("Announcement channels"),
    "PARTNERED": mark("Discord partner"),
    "PREVIEW_ENABLED": mark("Preview"),
    "PRIVATE_THREADS": mark("Private threads"),
    "ROLE_ICONS": mark("Role icons"),
    "TICKETED_EVENTS_ENABLED": mark("Events with tickets"),
    "VANITY_URL": mark("Own invite link"),
    "VERIFIED": mark("Verified"),
    "VIP_REGIONS": mark("Better voice quality"),
}
