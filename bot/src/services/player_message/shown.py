"""What a message currently shows."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from src.services.player_message.common import BAR_LENGTH
from src.utils.i18n import t
from src.utils.time import ms_to_clock


def progress(position: int, duration: int, is_stream: bool, lang: str) -> str:
    """Return the times with a bar in between."""
    if is_stream or duration <= 0:
        return f"🔴 {t('Live', lang)}"
    place = min(BAR_LENGTH - 1, max(0, position) * BAR_LENGTH // duration)
    bar = "▬" * place + "🔘" + "▬" * (BAR_LENGTH - 1 - place)
    return f"`{ms_to_clock(min(position, duration))}` {bar} `{ms_to_clock(duration)}`"


@dataclass
class Shown:
    channel_id: int
    message_id: int
    layout: bool = True
    card: Any = None
    idle: bool = False
