"""Which bot plays: VectoBeat itself or one of its further bots.

Discord lets a bot into one voice channel per server. For a second channel there are further bots
(see extra_bots.py) that have no commands and only play. The rest of the code does not need to know
which one it is working with: ``bot.lavalink``, ``bot.session``, ``bot.troubles`` and ``bot.comeback``
belong to the bot of the current seat. The seat is set once at the beginning, for a command by the
voice channel of the person, for an event of the player by the player. None means VectoBeat itself.
"""

from __future__ import annotations

from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any, Iterator, List, Optional, Set

_seat: ContextVar[Any] = ContextVar("seat", default=None)


def current() -> Any:
    """Return the further bot whose turn it is, or None for VectoBeat itself."""
    return _seat.get()


def take(seat: Any) -> None:
    """Set the seat for the rest of this task, and for everything it starts."""
    _seat.set(seat)


@contextmanager
def acting(seat: Any) -> Iterator[None]:
    token = _seat.set(seat)
    try:
        yield
    finally:
        _seat.reset(token)


def extras(bot: Any) -> List[Any]:
    """Return the further bots that are running."""
    found = getattr(getattr(bot, "extras", None), "bots", None)
    return found if isinstance(found, list) else []


def seats_on(bot: Any, guild_id: int) -> List[Any]:
    """Return VectoBeat and the further bots that have a player on this server."""
    return [None, *(extra for extra in extras(bot) if extra.lavalink.player_manager.get(guild_id))]


def own_ids(bot: Any) -> Set[int]:
    """Return the accounts of all bots of ours."""
    return {user.id for user in (getattr(entry, "user", None) for entry in (bot, *extras(bot))) if user}


def place(guild_id: int) -> Any:
    """Return a key for what belongs to one player and not to the server."""
    seat = current()
    return f"{guild_id}:{seat.number}" if seat else guild_id


def here(guild: Any) -> Any:
    """Return the server as the current bot sees it, with its own voice connection and rights."""
    seat = current()
    return (seat.get_guild(guild.id) or guild) if seat else guild


def channel_here(channel: Any) -> Any:
    """Return the voice channel as the current bot sees it. Only this one can be joined."""
    return (here(channel.guild).get_channel(channel.id) or channel) if current() else channel


def own_id(bot: Any) -> int:
    seat = current()
    return int((seat or bot).user.id)


class Seated:
    """An attribute of the bot that belongs to the current seat."""

    def __set_name__(self, _owner: Any, name: str) -> None:
        self.name = name

    def __get__(self, bot: Any, _owner: Any = None) -> Any:
        if bot is None:
            return self
        seat = current()
        if seat is not None:
            return getattr(seat, self.name)
        try:
            return bot.__dict__[self.name]
        except KeyError:
            raise AttributeError(self.name) from None

    def __set__(self, bot: Any, value: Any) -> None:
        bot.__dict__[self.name] = value


# ---------------------------------------------------------------------- choosing
def _of(bot: Any) -> Optional[Any]:
    return getattr(bot, "extras", None) if extras(bot) else None


def choose(bot: Any, inter: Any, *, starting: bool = False) -> None:
    """Take the seat for a command or a button: the bot in the voice channel of this person."""
    chooser = _of(bot)
    if chooser is None or inter.guild is None:
        return
    voice = getattr(inter.user, "voice", None)
    take(chooser.pick(inter.guild, getattr(getattr(voice, "channel", None), "id", None), starting=starting))


def start_in(bot: Any, guild: Any, channel: Any) -> None:
    """Take the seat of a bot that can play in this channel, a free further one if VectoBeat plays elsewhere."""
    if chooser := _of(bot):
        take(chooser.pick(guild, channel.id, starting=True, reserve=True))


async def choose_by_message(bot: Any, inter: Any) -> None:
    """Take the seat of the bot whose player message this is."""
    if chooser := _of(bot):
        take(await chooser.owner_of(inter.guild.id, inter.message.id) if inter.guild and inter.message else None)
