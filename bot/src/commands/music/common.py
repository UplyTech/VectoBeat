"""Values that several files of this folder share."""

from __future__ import annotations

import re

from src.utils.i18n import mark

MSG_NO_MUSIC_SERVER = mark("I can't reach the music server right now. Please try again in a few minutes.")
MSG_NOTHING_FOUND = mark("I found nothing for this search.")
URL_REGEX = re.compile(r"https?://", re.IGNORECASE)
VOICE_PERMISSIONS = ("connect", "speak", "view_channel")
# Discord wants an answer within three seconds.
SETTINGS_LOOKUP_SECONDS = 1.0
# Discord accepts changes to an answer for 15 minutes.
VOTE_BUTTON_SECONDS = 600
