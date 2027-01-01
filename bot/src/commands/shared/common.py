"""Values that several files of this folder share."""

from __future__ import annotations

from src.utils.i18n import mark

MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_MEMBER_UNKNOWN = mark("I couldn't find you on this server. Please try again.")
MSG_NOT_CONNECTED = mark("I'm not in a voice channel.")
MSG_NOTHING_PLAYING = mark("Nothing is playing right now.")
MSG_QUIZ = mark("A quiz is running. `/quiz stop` ends it.")
