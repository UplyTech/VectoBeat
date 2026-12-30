"""What people pick before they write to support, with the article that mostly helps.

The website asks the same in frontend/lib/support/questions.ts, the ids have to stay equal.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Tuple

from src.utils.i18n import mark


@dataclass(frozen=True)
class SupportTopic:
    id: str
    name: str
    hint: str = ""
    article: str = ""


TOPICS: Tuple[SupportTopic, ...] = (
    SupportTopic("sound", mark("The bot does not come into the channel"), mark("Mostly the bot lacks the right to connect. `/permissions` shows what is missing."), "first-song"),
    SupportTopic("sound", mark("The bot is there, but silent"), mark("Right-click the bot in the voice channel and look at the slider. Everybody has their own."), "no-sound"),
    SupportTopic("songs", mark("A song is not found or breaks off"), mark("Try the link instead of the title, or add the artist."), "first-song"),
    SupportTopic("songs", mark("Save or load a playlist"), "", "playlists"),
    SupportTopic("rights", mark("Who may do what"), "", "dj-role"),
    SupportTopic("panel", mark("The Control Panel"), "", "control-panel"),
    SupportTopic("plan", mark("Plan, payment or cancellation"), "", "plan"),
    SupportTopic("report", mark("Somebody behaves badly")),
    SupportTopic("other", mark("Something else")),
)
