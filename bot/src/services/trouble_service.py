"""A song breaks off: look for the same song elsewhere and go on at the same place.

After three attempts the next song plays. If five songs in a row fail, the music services are the
problem and not the songs, so the rest of the queue is kept instead of being used up.
"""

from __future__ import annotations

import asyncio
import logging
import re
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

import discord
from lavalink.errors import RequestError

from src.services.bot_options import may_note
from src.utils.cards import plain
from src.utils.i18n import guild_language, mark, t
from src.utils.youtube import MIRRORED, SONG_LEFT_OUT, YOUTUBE, youtube_enabled

logger = logging.getLogger("VectoBeat.Trouble")

ATTEMPTS = 3
GIVE_UP_AFTER = 5
SEARCH_SECONDS = 8
NOTE_SECONDS = 30.0
# A song that ran for this long was fine, whatever happened to it then.
PLAYED_MS = 10_000
# The same recording has the same length, give or take an intro.
LENGTH_MS = 7_000
SOURCES: Tuple[Tuple[str, str], ...] = (
    ("ytmsearch", "youtube"), ("ytsearch", "youtube"), ("scsearch", "soundcloud"), ("dzsearch", "deezer"), ("amsearch", "applemusic"))
# Other recordings of the same title.
VERSIONS = frozenset("live cover remix karaoke instrumental nightcore slowed reverb sped acoustic 8d mashup reaction".split())
FILLERS = frozenset("official video audio music lyrics lyric hd hq 4k feat ft the a remastered remaster visualizer".split())

OTHER_SOURCE = mark("**{title}** broke off. I'm playing it from another source.")
SKIPPED = mark("**{title}** can't be played right now. On to the next song.")
GAVE_UP = mark("No song can be played at the moment. The queue stays as it is, `/resume` goes on with it.")


def _words(text: Any) -> set[str]:
    return set(re.findall(r"\w+", str(text or "").lower()))


def same_song(wanted: Any, other: Any) -> bool:
    """Return whether ``other`` is the same recording, judged by title, artist and length."""
    if abs(int(wanted.duration or 0) - int(other.duration or 0)) > LENGTH_MS:
        return False
    title, artist, found = _words(wanted.title), _words(wanted.author), _words(other.title) | _words(other.author)
    if (title | artist) & VERSIONS != found & VERSIONS:
        return False
    # Many titles are "artist - title", so the artist alone says nothing.
    needed = (title - artist - FILLERS) or title
    return len(needed & found) >= max(1, round(len(needed) * 0.8))


@dataclass
class _Note:
    channel: Any
    message_id: int
    until: float


class Troubles:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._tasks: Dict[Any, asyncio.Task[None]] = {}
        self._notes: Dict[Any, _Note] = {}

    # ------------------------------------------------------------------ what the player reports
    def rescue(self, player: Any, track: Any) -> bool:
        """Take care of a song that broke off. Returns False if the player shall simply go on."""
        if player.fetch("quiz") or getattr(track, "is_stream", False):
            return False
        running = self._tasks.get(player.guild_id)
        if running and not running.done():
            return True
        self._tasks[player.guild_id] = asyncio.create_task(self._guarded(player, track))
        return True

    async def settled(self, guild_id: int) -> None:
        if task := self._tasks.get(guild_id):
            await task

    async def _guarded(self, player: Any, track: Any) -> None:
        try:
            await self._rescue(player, track)
        except Exception:
            logger.exception("Could not replace a song in guild %s", player.guild_id)

    async def _rescue(self, player: Any, track: Any) -> None:
        position = int(player.position or 0)
        failures = int(player.fetch("failures") or 0)
        if position > PLAYED_MS:
            failures = 0
        else:  # it may just as well have been silent
            position = 0
        tried: List[str] = [*(track.extra.get("tried") or []), track.track]
        first = track.extra.get("first") or track
        position = max(position, int(track.extra.get("place") or 0))
        other = await self._find(player, first, tried) if len(tried) <= ATTEMPTS else None
        if player.current is not track or player._next is not None:
            return  # somebody has skipped or stopped meanwhile
        # On repeat the player would put the broken song back into the queue.
        player.current = None
        if other is not None:
            other.requester = track.requester
            other.extra.update({"tried": tried, "first": first, "place": position, "continues": True})
            await player.play(other, **({"start_time": position} if 0 < position < other.duration else {}))
            await self._tell(player, OTHER_SOURCE, first)
            return
        failures += 1
        player.store("failures", failures)
        if watch := getattr(self.bot, "watch", None):
            await watch.failed(player.guild_id)
        if failures >= GIVE_UP_AFTER and player.queue:
            player.store("failures", 0)
            await player.stop()
            await self._tell(player, GAVE_UP, first)
            if session := getattr(self.bot, "session", None):
                session.stopped(player)
            return
        try:
            await player.play()
        except RequestError as exc:
            logger.warning("The next song did not start in guild %s: %s", player.guild_id, exc)
        await self._tell(player, SKIPPED, first)

    # ------------------------------------------------------------------ the same song elsewhere
    async def elsewhere(self, player: Any, song: Any) -> Any:
        """Return the same song from a service that does not need YouTube, or None."""
        return await self._find(player, song, [song.track])

    async def left_out(self, player: Any, song: Any) -> None:
        await self._tell(player, SONG_LEFT_OUT, song)

    async def _find(self, player: Any, song: Any, tried: List[str]) -> Any:
        words = str(song.title) if _words(song.author) <= _words(song.title) else f"{song.author} {song.title}"
        broken = str(song.source_name or "").lower()
        # Another service first, then another upload on the same one.
        closed = frozenset() if youtube_enabled() else YOUTUBE | MIRRORED
        sources = [entry for entry in SOURCES if entry[1] not in closed]
        for search, _source in sorted(sources, key=lambda entry: entry[1] == broken):
            try:
                result = await asyncio.wait_for(self.bot.lavalink.get_tracks(f"{search}:{words}"), SEARCH_SECONDS)
            except Exception as exc:  # a source that is not switched on answers with an error
                logger.debug("Search with %s failed: %r", search, exc)
                continue
            fitting = [entry for entry in result.tracks if entry.track not in tried and same_song(song, entry)]
            if settings := getattr(self.bot, "server_settings", None):
                fitting, _allowed, _level = await settings.filter_tracks_for_guild(player.guild_id, fitting)
            if fitting:
                return fitting[0]
        return None

    # ------------------------------------------------------------------ saying it
    async def _tell(self, player: Any, text: str, song: Any) -> None:
        """Say it in one message that changes with what happens and then goes away."""
        channel = self.bot.session.messages.channel_for(player)
        if channel is None or not await may_note(self.bot, player.guild_id, "trouble"):
            return
        lang = guild_language(self.bot, self.bot.get_guild(player.guild_id))
        await self.note(player.guild_id, channel, t(text, lang, title=discord.utils.escape_markdown(str(song.title))[:200]))

    async def note(self, key: Any, channel: Any, sentence: str) -> None:
        last: Optional[_Note] = self._notes.get(key)
        quiet = discord.AllowedMentions.none()
        try:
            if last and last.channel == channel and last.until > time.monotonic() + 3:
                await channel.get_partial_message(last.message_id).edit(view=plain(sentence), allowed_mentions=quiet)
                return
            message = await channel.send(view=plain(sentence), silent=True, delete_after=NOTE_SECONDS, allowed_mentions=quiet)
            self._notes[key] = _Note(channel, message.id, time.monotonic() + NOTE_SECONDS)
        except discord.HTTPException as exc:
            logger.debug("Note not written: %s", exc)

    def close(self) -> None:
        for task in self._tasks.values():
            task.cancel()
