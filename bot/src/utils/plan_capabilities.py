"""Helper utilities to load plan capability definitions shared across the stack."""

from __future__ import annotations

import json
import logging
import os
from functools import lru_cache
from pathlib import Path
from typing import Any

import aiofiles

logger = logging.getLogger("VectoBeat.PlanCapabilities")


def _resolve_plan_capabilities_path() -> Path:
    """Locate plan-capabilities.json for a checkout and for the container image.

    In the repository the file sits next to ``bot/`` (``parents[3]``); the bot image
    copies it to ``/app`` next to ``src/`` (``parents[2]``). ``PLAN_CAPABILITIES_PATH``
    overrides both.
    """
    override = os.getenv("PLAN_CAPABILITIES_PATH")
    if override:
        return Path(override)
    here = Path(__file__).resolve()
    candidates = [here.parents[3] / "plan-capabilities.json", here.parents[2] / "plan-capabilities.json"]
    return next((path for path in candidates if path.exists()), candidates[0])


PLAN_CAPABILITIES_PATH = _resolve_plan_capabilities_path()

_DEFAULT_CAPABILITIES = {
    "free": {
        "serverSettings": {
            "aiRecommendations": False,
            "maxAutomationLevel": "off",
            "maxAnalyticsMode": "basic",
            "allowedLavalinkRegions": ["auto"],
        }
    }
}

_PLAN_CAPABILITIES: dict[str, dict[str, Any]] = _DEFAULT_CAPABILITIES.copy()


async def load_plan_capabilities_async() -> None:
    """Load plan capabilities from disk asynchronously."""
    global _PLAN_CAPABILITIES
    try:
        if PLAN_CAPABILITIES_PATH.exists():
            async with aiofiles.open(PLAN_CAPABILITIES_PATH, "r", encoding="utf-8") as f:
                content = await f.read()
            _PLAN_CAPABILITIES = json.loads(content)
            get_plan_capabilities.cache_clear()
            logger.info("Loaded plan capabilities from %s", PLAN_CAPABILITIES_PATH)
        else:
            logger.warning("Plan capabilities file not found at %s, using defaults", PLAN_CAPABILITIES_PATH)
    except Exception as e:
        logger.error("Failed to load plan capabilities: %s", e)
        _PLAN_CAPABILITIES = _DEFAULT_CAPABILITIES.copy()


# Plans sold before the switch to four plans; cached or stored settings may still carry these ids.
LEGACY_TIERS = {"growth": "pro", "scale": "enterprise"}


def normalize_tier(tier: str | None) -> str:
    """Return the current plan id for ``tier`` (retired plans map to their successor)."""
    normalized = str(tier or "free").strip().lower() or "free"
    return LEGACY_TIERS.get(normalized, normalized)


@lru_cache(maxsize=None)
def get_plan_capabilities(tier: str) -> dict[str, Any]:
    """Return capability snapshot for ``tier`` (defaults to Free)."""
    normalized = normalize_tier(tier)
    return _PLAN_CAPABILITIES.get(normalized, _PLAN_CAPABILITIES.get("free", _DEFAULT_CAPABILITIES["free"]))
