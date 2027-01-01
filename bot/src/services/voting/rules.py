"""The rules for songs on one server."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import Any, Dict, Iterable, List, Optional, Tuple

import discord

from src.services.bot_options import option
from src.services.voting.common import logger

MINUTE = 60_000
# Longest song of each plan. Plans that are missing have no limit.
PLAN_SONG_MS: Dict[str, int] = {"free": 10 * MINUTE, "starter": 12 * MINUTE}
SETTINGS_LOOKUP_SECONDS = 1.0

@dataclass(frozen=True)
class SongRules:
    """Limits for new songs. ``None`` means no limit."""

    max_ms: Optional[int] = None
    per_person: Optional[int] = None

    def pick(
        self, tracks: Iterable[Any], queue: Iterable[Any], user_id: int, *, unlimited: bool = False
    ) -> Tuple[List[Any], int, int]:
        """Return the songs that may be added, how many are too long and how many are over the limit.

        ``unlimited`` is for DJs: the limit per person does not hold for them, the length does.
        """
        tracks = list(tracks)
        fitting = [track for track in tracks if not self.max_ms or int(getattr(track, "duration", 0) or 0) <= self.max_ms]
        too_long = len(tracks) - len(fitting)
        if unlimited or not self.per_person:
            return fitting, too_long, 0
        waiting = sum(1 for track in queue if getattr(track, "requester", None) == user_id)
        accepted = fitting[: max(0, self.per_person - waiting)]
        return accepted, too_long, len(fitting) - len(accepted)


# ---------------------------------------------------------------------- whose turn it is
def take_turns(queue: List[Any], current: Any = None) -> None:
    """Sort the queue so that everybody has one song, then everybody a second one, and so on.

    The order within a person stays. Whoever is being played has had a turn already.
    """
    turns: Dict[Any, int] = {}
    if current is not None:
        turns[getattr(current, "requester", None) or 0] = 1
    rounds = []
    for track in queue:
        person = getattr(track, "requester", None) or 0
        rounds.append(turns.get(person, 0))
        turns[person] = rounds[-1] + 1
    queue[:] = [track for _turn, _place, track in sorted(zip(rounds, range(len(queue)), queue), key=lambda entry: entry[:2])]


async def arrange(bot: Any, player: Any) -> None:
    """Let people take turns if the server wants that. Call it after songs were added."""
    if await option(bot, player.guild_id, "takeTurns"):
        take_turns(player.queue, player.current)


# ---------------------------------------------------------------------- who may
def verdict(bot: Any, guild_id: int, member: discord.Member, mode: str) -> str:
    """Return ``yes``, ``dj`` (only DJs may) or ``vote`` (the listeners decide).

    ``auto`` keeps the rule from before the setting: DJ roles decide, and without one everyone may.
    """
    manager = bot.dj_permissions
    if mode == "everyone" or manager.is_dj(guild_id, member):
        return "yes"
    if mode == "vote":
        return "vote"
    return "yes" if mode == "auto" and manager.has_access(guild_id, member) else "dj"


def votes_needed(listeners: int, percent: int = 50) -> int:
    """Return how many votes a skip needs: more than ``percent`` of the listeners, at most all of them."""
    return max(1, min(listeners, listeners * percent // 100 + 1))


async def mode_of(bot: Any, guild_id: int, action: str) -> str:
    """Return the server's rule for ``add`` or ``sort``. Without an answer in time the DJ roles decide."""
    settings = getattr(bot, "server_settings", None)
    read = getattr(settings, f"{action}_mode", None)
    if read is None:
        return "auto"
    lookup = asyncio.ensure_future(read(guild_id))
    try:
        # Shielded: a slow answer still reaches the cache and counts for the next command.
        return await asyncio.wait_for(asyncio.shield(lookup), SETTINGS_LOOKUP_SECONDS)
    except Exception as exc:
        lookup.add_done_callback(lambda done: done.cancelled() or done.exception())
        logger.warning("Could not read who may %s songs in guild %s: %r", action, guild_id, exc)
        return "auto"
