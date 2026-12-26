"""Server-side switch for selling paid plans (owner decision 19.11.2026, issue #80).

Same variable as the frontend (shared .env): only ``PAYMENTS_ENABLED=true``
or ``1`` turns sales on. While off, the bot offers no checkout links.
"""

from __future__ import annotations

import os
from typing import Mapping

from src.utils.i18n import mark

PAYMENTS_SOON_MESSAGE = mark("Paid plans are coming soon.")


def payments_enabled(env: Mapping[str, str] | None = None) -> bool:
    value = (env if env is not None else os.environ).get("PAYMENTS_ENABLED", "")
    return value.strip().lower() in {"true", "1"}
