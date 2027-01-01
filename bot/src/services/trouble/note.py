"""What one server was told last."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass
class _Note:
    channel: Any
    message_id: int
    until: float
