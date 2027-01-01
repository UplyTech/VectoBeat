"""Values that several files of this folder share."""

from __future__ import annotations

import logging

logger = logging.getLogger("VectoBeat.SongRules")
VOTE_SECONDS = 600
OPEN_VOTES = 5
# Discord wants an answer within three seconds.
MEMBER_LOOKUP_SECONDS = 1.5
