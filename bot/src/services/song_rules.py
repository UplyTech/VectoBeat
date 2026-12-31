"""Rules a server sets for songs: who may add and sort, how long they are, how many per person.

A server can let the listeners vote. The votes live with the player, so that a vote from
Discord and one from the website count for the same question.
"""

from __future__ import annotations

import asyncio
import logging
import time
import uuid
from dataclasses import dataclass, field
from typing import Any, Awaitable, Callable, Dict, Iterable, List, Optional, Set, Tuple

import discord

from src.services import seats
from src.services.bot_options import option
from src.utils.cards import card, CardView
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.replies import short_answer
from src.utils.tone import say

logger = logging.getLogger("VectoBeat.SongRules")

MINUTE = 60_000
# Longest song of each plan. Plans that are missing have no limit.
PLAN_SONG_MS: Dict[str, int] = {"free": 10 * MINUTE, "starter": 12 * MINUTE}
VOTE_SECONDS = 600
OPEN_VOTES = 5
# Discord wants an answer within three seconds.
MEMBER_LOOKUP_SECONDS = 1.5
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


async def ask_listeners(
    bot: Any, inter: discord.Interaction, player: Any, kind: str, label: str, run: Callable[[], Awaitable[Any]]
) -> None:
    """Open a vote with a button. Whoever asks has already voted. Someone alone in the channel decides."""
    proposal = propose(player, kind, label, inter.user.id, run)
    try:
        counted = await _count(bot, inter, player, proposal)
    except PermissionError:
        open_votes(player).pop(proposal.id, None)
        return
    lang = language_for(inter, public=True)
    factory = EmbedFactory(inter.guild.id, lang)
    if not counted or counted[0] <= 0:
        await _answer(inter, view=card(factory.success(_done(bot, inter.guild.id, kind, lang), label)))
        return
    view = SongVoteView(bot, player, proposal, lang)
    view.origin = inter
    await _answer(inter, view=card(factory.primary(_title(kind, lang), f"{label}\n{missing_votes(counted[0], lang)}"), view))


class SongVoteView(CardView):
    """Button below a vote on a song or on the order of the queue."""

    def __init__(self, bot: Any, player: Any, proposal: Proposal, lang: str) -> None:
        super().__init__(timeout=VOTE_SECONDS)
        self.bot = bot
        self.player = player
        self.proposal = proposal
        self.origin: Optional[discord.Interaction] = None
        self.lang = lang
        self.agree.label = t("I'm for it", lang)

    async def interaction_check(self, interaction: discord.Interaction, /) -> bool:
        seats.choose(self.bot, interaction)
        return True

    @discord.ui.button(emoji="👍", style=discord.ButtonStyle.primary)
    async def agree(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        own = language_for(interaction)
        try:
            counted = await _count(self.bot, interaction, self.player, self.proposal)
        except PermissionError:
            return
        factory = EmbedFactory(interaction.guild.id, self.lang)
        if counted is None:
            self.stop()
            await interaction.response.edit_message(view=self.closed())
            await interaction.followup.send(view=card(EmbedFactory(interaction.guild.id, own).warning(t("This vote is over.", own))), ephemeral=True)
        elif counted[0] <= 0:
            self.stop()
            await interaction.response.edit_message(view=card(factory.success(_done(self.bot, interaction.guild.id, self.proposal.kind, self.lang), self.proposal.label)))
        elif counted[1]:
            text = f"{t('You have already voted.', own)} {missing_votes(counted[0], own)}"
            await interaction.response.send_message(view=card(EmbedFactory(interaction.guild.id, own).warning(_title(self.proposal.kind, own), text)), ephemeral=True)
        else:
            text = f"{self.proposal.label}\n{missing_votes(counted[0], self.lang)}"
            await interaction.response.edit_message(view=card(factory.primary(_title(self.proposal.kind, self.lang), text), self))

    async def on_timeout(self) -> None:
        """Remove the button, it no longer works."""
        if self.origin:
            try:
                await self.origin.edit_original_response(view=self.closed())
            except discord.HTTPException:
                pass
