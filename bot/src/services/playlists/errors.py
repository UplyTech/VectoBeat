"""Limits and errors of saved playlists."""

from __future__ import annotations

import math
from typing import Dict

# How many playlists a server may keep, by plan.
PLAYLIST_STORAGE_LIMITS: Dict[str, float] = {"free": 0, "starter": 50, "pro": math.inf, "enterprise": math.inf}

class PlaylistStorageError(RuntimeError):
    """Raised when playlist persistence fails."""
