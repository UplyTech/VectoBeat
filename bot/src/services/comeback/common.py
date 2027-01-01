"""Values that several files of this folder share."""

from __future__ import annotations

import logging

from src.utils.i18n import mark

logger = logging.getLogger("VectoBeat.Comeback")
CONNECT_SECONDS = 5
BACK = mark("I was away for a moment. **{title}** goes on where it was.")
