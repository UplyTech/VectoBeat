"""Values that several files of this folder share."""

from __future__ import annotations

from datetime import timedelta

# Songs until six in the morning belong to the evening before.
DAY_STARTS = timedelta(hours=6)
DAY_SECONDS = 24 * 3600
# Twice 30 days, to compare a month with the one before.
KEEP_DAYS = 65 * DAY_SECONDS
KEEP_PEOPLE = 400 * DAY_SECONDS
KEEP_AFTER_LEAVING = 30 * DAY_SECONDS
# That long the history says who added a song. After that only of people who have agreed.
NAMED_FOR = timedelta(hours=24)
# Longer than this counts as a radio stream that somebody left running.
LONGEST_SONG_MS = 6 * 3600 * 1000
PERIODS = ("week", "month", "year", "all")
CONSENT = "panel:stats-consent"
SPLIT = "\x1f"
