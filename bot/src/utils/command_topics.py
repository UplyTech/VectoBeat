"""Which commands belong together in the help."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Dict, Optional

from src.utils.i18n import mark

LAST_PLACE = 1000

@dataclass(frozen=True)
class Topic:
    """A button on the first page of /help. It appears as soon as one command belongs to it."""

    place: int
    emoji: str
    name: str

PLAY = Topic(1, "🎵", mark("Play music"))
PLAYING = Topic(2, "⏯️", mark("While it plays"))
QUEUE = Topic(3, "📜", mark("Queue"))
FUN = Topic(4, "❤️", mark("Favorites and fun"))
SET_UP = Topic(5, "⚙️", mark("Set up"))

def about(*, topic: Optional[Topic] = None, place: int = LAST_PLACE, words: str = "", example: str = "", needs: str = "", staff: bool = False) -> Dict[str, Any]:
    """Describe a command for the help.

    ``words`` are the ones people use for what it does, in any language. ``example`` is what
    could stand behind it. ``needs`` names a right that the command checks by itself.
    """
    return {"topic": topic, "place": place, "words": words, "example": example, "needs": needs, "staff": staff}
