"""Values that several files of this folder share."""

from __future__ import annotations

import logging

from src.utils.legal_links import WEBSITE_URL

logger = logging.getLogger("VectoBeat.Help")
GUIDE_URL = f"{WEBSITE_URL}/guide"
# Discord wants an answer within three seconds.
LOOKUP_SECONDS = 1.0
# A message holds 4000 characters, with title and footer.
MAX_PAGE = 3500
# A menu holds 25 entries, a row five buttons.
MAX_OPTIONS = 25
MAX_BUTTONS = 5
RESULTS = 5
FILLERS = frozenset("the this that and for with how what can want make machen will ich die der das den ein eine einen wie kann mit und mein meine meinen als bitte".split())
