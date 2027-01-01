"""Values that several files of this folder share."""

from __future__ import annotations

from src.utils.i18n import mark

REQUIRED_VOICE_PERMS = ("connect", "speak", "view_channel", "use_voice_activation")
MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_NO_MUSIC_SERVER = mark("I can't reach the music server right now. Please try again in a few minutes.")
