"""Votes on songs that need the consent of the others."""

from __future__ import annotations

import asyncio
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Dict, Optional, Set, Tuple

import discord

from src.services import seats
from src.services.voting.common import MEMBER_LOOKUP_SECONDS, OPEN_VOTES, VOTE_SECONDS, logger
from src.utils.i18n import t, tn
from src.utils.replies import short_answer
from src.utils.tone import say


# ---------------------------------------------------------------------- votes
@dataclass
class Proposal:
    """Something the listeners decide on. ``run`` carries it out."""

    kind: str
    label: str
    requester: int
    run: Callable[[], Awaitable[Any]]
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:12])
    votes: Set[int] = field(default_factory=set)
    ends: float = field(default_factory=lambda: time.monotonic() + VOTE_SECONDS)


def open_votes(player: Any) -> Dict[str, Proposal]:
    """Return the votes that are still running, oldest first."""
    now = time.monotonic()
    votes = {key: entry for key, entry in (player.fetch("song_votes") or {}).items() if entry.ends > now}
    player.store("song_votes", votes)
    return votes


def propose(player: Any, kind: str, label: str, requester: int, run: Callable[[], Awaitable[Any]]) -> Proposal:
    """Open a vote. The oldest one ends if there are too many."""
    votes = open_votes(player)
    while len(votes) >= OPEN_VOTES:
        votes.pop(next(iter(votes)))
    proposal = Proposal(kind, label, requester, run)
    votes[proposal.id] = proposal
    return proposal


async def vote(
    player: Any, proposal_id: str, user_id: int, listeners: Set[int], *, decides: bool = False
) -> Optional[Tuple[int, bool]]:
    """Count one vote. Returns the votes still missing and whether this person had voted before.

    ``None`` means that the vote is over. ``decides`` is for DJs, their vote is enough.
    """
    votes = open_votes(player)
    proposal = votes.get(proposal_id)
    if proposal is None:
        return None
    repeated = user_id in proposal.votes
    proposal.votes.add(user_id)
    missing = 0 if decides else len(listeners) // 2 + 1 - len(proposal.votes & listeners)
    if missing > 0:
        return missing, repeated
    # Removed before the first await, so that two votes at the same time cannot run it twice.
    votes.pop(proposal_id)
    await proposal.run()
    return 0, repeated


async def listeners_of(bot: Any, guild: Any, channel: Any, player: Any) -> Set[int]:
    """Return the IDs of the people in the voice channel.

    The bot keeps no members in memory, so ``channel.members`` is empty. Discord is asked
    once per account whether it is a bot. Without an answer it counts as a person.
    """
    is_bot: Dict[int, bool] = player.fetch("bot_accounts") or {}
    is_bot.update(dict.fromkeys(seats.own_ids(bot), True))
    unknown = [user_id for user_id in channel.voice_states if user_id not in is_bot][:100]
    if unknown:
        try:
            query = guild.query_members(user_ids=unknown, limit=100, cache=False)
            for member in await asyncio.wait_for(query, MEMBER_LOOKUP_SECONDS):
                is_bot[member.id] = member.bot
        except Exception as exc:
            logger.warning("Could not look up the listeners in guild %s: %r", guild.id, exc)
    player.store("bot_accounts", is_bot)
    return {user_id for user_id in channel.voice_states if not is_bot.get(user_id)}


def missing_votes(missing: int, lang: str) -> str:
    return tn("{count} more vote is needed.", "{count} more votes are needed.", missing, lang)


# ---------------------------------------------------------------------- votes in Discord
async def _answer(inter: discord.Interaction, **content: Any) -> None:
    if inter.response.is_done():
        await inter.followup.send(**content)
    else:
        await inter.response.send_message(**content)


async def _count(bot: Any, inter: discord.Interaction, player: Any, proposal: Proposal) -> Optional[Tuple[int, bool]]:
    """Count the vote of the person behind ``inter``. Tells people outside the channel to join and raises."""
    channel = inter.guild.get_channel(player.channel_id) if player.channel_id else None
    if inter.user.id not in getattr(channel, "voice_states", {}):
        await short_answer(inter, "Join my voice channel to vote.")
        raise PermissionError
    listeners = await listeners_of(bot, inter.guild, channel, player)
    return await vote(player, proposal.id, inter.user.id, listeners)


def _title(kind: str, lang: str) -> str:
    return t("Add this song?", lang) if kind == "add" else t("Change the queue?", lang)


def _done(bot: Any, guild_id: int, kind: str, lang: str) -> str:
    return say(bot, guild_id, "Added to the queue", lang) if kind == "add" else t("The queue was changed", lang)
