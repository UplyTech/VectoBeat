"""Quieter by itself: at night, when many people are in the channel, or because a rule of the server says so.

Each reason notes what it wants. The volume follows when a reason changes, and whoever turns the volume by
hand is right until then. Without a reason the volume from before comes back.
"""

from __future__ import annotations

from typing import Any, Dict

from src.services.bot_options import option
from src.services.voting.votes import listeners_of

# From so many people on, and how loud the music still is then.
STEPS = ((11, 50), (7, 65), (4, 80))


def share_for(people: int) -> int:
    """Return the volume in percent of the usual one. Only heads are counted, nobody is listened to."""
    return next((share for least, share in STEPS if people >= least), 100)


async def _settle(player: Any, reasons: Dict[str, int]) -> bool:
    """Set the volume the reasons lead to. ``share`` lowers it by percent, every other reason is a limit."""
    known = player.fetch("auto_volume") or {"base": int(player.volume), "set": int(player.volume), "reasons": {}}
    if known["reasons"] == reasons:
        return False
    current = int(player.volume)
    base = known["base"] if current == known["set"] else current  # somebody has turned it by hand
    limits = [value for name, value in reasons.items() if name != "share"]
    wanted = min([base * reasons.get("share", 100) // 100, *limits])
    player.store("auto_volume", {"base": base, "set": wanted, "reasons": reasons} if reasons else None)
    if wanted == current:
        return False
    await player.set_volume(wanted)
    return True


async def quieter(player: Any, reason: str, value: int | None) -> bool:
    """Note or remove one reason. Returns whether the volume has changed."""
    reasons = dict((player.fetch("auto_volume") or {}).get("reasons") or {})
    if value is None:
        reasons.pop(reason, None)
    else:
        reasons[reason] = int(value)
    return await _settle(player, reasons)


async def by_people(bot: Any, guild: Any, player: Any) -> bool:
    """Adapt the volume to the number of people in the channel, if the server wants that."""
    channel = guild.get_channel(int(player.channel_id)) if player.channel_id else None
    if channel is None:
        return False
    share = 100
    if await option(bot, guild.id, "quietByPeople"):
        share = share_for(len(await listeners_of(bot, guild, channel, player)))
    return await quieter(player, "share", share if share < 100 else None)
