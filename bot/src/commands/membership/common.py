"""Values that several files of this folder share."""

from __future__ import annotations

from src.utils.i18n import mark

SOURCE_LABELS = {"core": mark("5 sources"), "extended": mark("15 sources"), "unlimited": mark("All sources")}
AUTOMATION_LABELS = {
    "off": mark("Off"),
    "smart": mark("Only when something is stuck"),
    "full": mark("Everything by itself"),
}
