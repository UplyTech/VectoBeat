"""Values that several files of this folder share."""

from __future__ import annotations

import logging

logger = logging.getLogger("VectoBeat.Storage")
AT_ONCE = 20
LARGEST_BATCH = 3_000_000
PATH = "/api/bot/records"
