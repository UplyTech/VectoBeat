"""The settings for the bot in Discord. Each has a default, so that it works without the Control Panel."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict, Tuple

from src.utils.plan_capabilities import normalize_tier

logger = logging.getLogger("VectoBeat.Options")

# Discord wants an answer within three seconds.
LOOKUP_SECONDS = 1.0

# The first choice is the default.
CHOICES: Dict[str, Tuple[str, ...]] = {
    "playerMessage": ("one", "per_song", "on_request"),
    "botTone": ("casual", "matter-of-fact", "skull"),
    "eveningSummary": ("summary", "goodbye", "silent"),
    "achievementNotice": ("private", "channel", "silent"),
    "chatNotes": ("important", "all", "none"),
}
# Default, lowest and highest value.
NUMBERS: Dict[str, Tuple[int, int, int]] = {"leaveAfterMinutes": (5, 1, 60), "voteSkipPercent": (50, 10, 100)}
SWITCHES = ("stayConnected", "channelStatus", "takeTurns", "blockExplicit", "streamerMode", "askToPlay", "quietByPeople")
TEXTS = ("blockedSongs",)

BOT_DEFAULTS: Dict[str, Any] = {
    **{name: values[0] for name, values in CHOICES.items()},
    **{name: values[0] for name, values in NUMBERS.items()},
    **{name: False for name in SWITCHES},
    **{name: "" for name in TEXTS},
}


def clean(name: str, value: Any) -> Any:
    """Return the value if it is allowed, otherwise the nearest one or the default."""
    if name in CHOICES:
        return value if value in CHOICES[name] else CHOICES[name][0]
    if name in NUMBERS:
        default, lowest, highest = NUMBERS[name]
        try:
            return max(lowest, min(highest, int(value)))
        except (TypeError, ValueError):
            return default
    return value is True if name in SWITCHES else str(value or "")


async def _state(bot: Any, guild_id: int) -> Any:
    settings = getattr(bot, "server_settings", None)
    if settings is None or not hasattr(settings, "get_settings"):
        return None
    lookup: Any = None
    try:
        lookup = asyncio.ensure_future(settings.get_settings(guild_id))
        # Shielded: a slow answer still reaches the cache and counts the next time.
        return await asyncio.wait_for(asyncio.shield(lookup), LOOKUP_SECONDS)
    except Exception as exc:
        if lookup is not None:
            lookup.add_done_callback(lambda done: done.cancelled() or done.exception())
        logger.warning("Could not read the settings of guild %s: %r", guild_id, exc)
        return None


async def option(bot: Any, guild_id: int, name: str) -> Any:
    """Return a setting of the server, or its default if there is no answer in time."""
    state = await _state(bot, guild_id)
    return clean(name, state.settings.get(name, BOT_DEFAULTS[name]) if state else BOT_DEFAULTS[name])


async def may_note(bot: Any, guild_id: int, kind: str = "extra") -> bool:
    """Return whether the bot may write something nobody asked for.

    ``trouble`` is said unless the server wants no notes at all, ``extra`` only if it wants all of them.
    """
    choice = await option(bot, guild_id, "chatNotes")
    return choice == "all" or (choice == "important" and kind == "trouble")


async def stays_connected(bot: Any, guild_id: int) -> bool:
    """Return whether the bot stays around the clock. This comes with the Starter plan, or our team has allowed it."""
    state = await _state(bot, guild_id)
    if state and state.settings.get("aroundTheClock") is True:
        return True
    return bool(state and normalize_tier(state.tier) != "free" and clean("stayConnected", state.settings.get("stayConnected")))
