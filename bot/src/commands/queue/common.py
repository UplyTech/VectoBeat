"""Values that several files of this folder share."""

from __future__ import annotations

import lavalink

from src.utils.i18n import mark
from src.utils.time import ms_to_clock

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")
MSG_QUEUE_EMPTY = mark("The queue is empty.")
MSG_NO_SUCH_POSITION = mark("There is no song at this position.")
MSG_PLAYLISTS_NEED_PLAN = mark("Playlists come with the Starter plan. This server is on the Free plan.")
MSG_PLAYLISTS_UNAVAILABLE = mark("I can't reach the saved playlists right now. Please try again later.")
MSG_PLAYLIST_NAME = mark("The name needs 1 to 64 characters.")

def track_str(track: lavalink.AudioTrack) -> str:
    """Return a rich string describing a Lavalink track."""
    return f"**{track.title}** — `{track.author}` (`{ms_to_clock(track.duration)}`)"

PLAN_LABELS = {
    "free": "Free",
    "starter": "Starter",
    "pro": "Pro",
    "enterprise": "Enterprise",
}
