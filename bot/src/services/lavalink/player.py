"""The player of one server."""

from __future__ import annotations

import random
import time
from typing import Any

import lavalink
from lavalink.common import MISSING
from lavalink.events import TrackEndEvent, TrackStuckEvent
from lavalink.server import EndReason

from src.services import seats
from src.utils import youtube

STARTING_SECONDS = 5.0
# So many songs in a row are looked up at another service before the queue waits.
LOOKUPS = 5

def is_greeting(track: Any) -> bool:
    """Return whether this is the short song for somebody who has just come in, see greeting_service.py."""
    return (getattr(track, "extra", None) or {}).get("greeting") is True


class VectoPlayer(lavalink.DefaultPlayer):
    """Custom Lavalink player that stores guild metadata."""

    __slots__ = ("text_channel_id", "_asked_at")

    def __init__(self, guild_id: int, node: lavalink.Node) -> None:
        super().__init__(guild_id, node)
        self.text_channel_id: int | None = None
        self._asked_at = 0.0

    @property
    def starting(self) -> bool:
        """Return whether a song was sent to Lavalink a moment ago. ``current`` changes only once it has confirmed that."""
        return self._next is not None and time.monotonic() - self._asked_at < STARTING_SECONDS

    @property
    def greeting(self) -> bool:
        """Return whether a greeting is playing or about to."""
        return is_greeting(self.current) or is_greeting(self._next)

    async def greet(self, track: Any, start: int, length: int) -> None:
        """Play a part of ``track``, then go on with what was playing before."""
        track.extra["greeting"] = True
        if self.current is not None:
            self.store("interrupted", (self.current, 0 if self.current.is_stream else int(self.position or 0)))
            # On repeat the player would put the interrupted song into the queue.
            self.current = None
        length = min(length, int(track.duration) - start)
        await self.play(track, start_time=start, end_time=start + length)

    async def _after_greeting(self) -> None:
        song, position = self.fetch("interrupted") or (None, 0)
        self.store("interrupted", None)
        self.current = None
        if song is not None:
            song.extra["continues"] = True
            if 0 < position < song.duration:
                await self.play(song, start_time=position)
            else:
                await self.play(song)
        elif self.queue:
            await self.play()

    async def stop(self) -> None:
        self.store("interrupted", None)
        await super().stop()

    async def play_track(self, track: Any, start_time: Any = MISSING, end_time: Any = MISSING, *arguments: Any, **options: Any) -> Any:
        self._asked_at = time.monotonic()
        if youtube.needs_replacement(track):
            return await self._play_elsewhere(track, start_time, end_time, *arguments, **options)
        return await super().play_track(track, start_time, end_time, *arguments, **options)

    async def _play_elsewhere(self, track: Any, start_time: Any, end_time: Any, *arguments: Any, **options: Any) -> Any:
        """YouTube is switched off: play the same song from another service, or else the next one."""
        find = getattr(self.client, "elsewhere", None)
        for _ in range(LOOKUPS):
            other = await find(self, track) if find else None
            if other is not None:
                other.requester = track.requester
                other.extra.update(track.extra)
                begin = start_time if start_time is not MISSING and start_time < other.duration else MISSING
                end = min(end_time, other.duration) if end_time is not MISSING else MISSING
                self._last_position = 0 if begin is MISSING else begin
                self._asked_at = time.monotonic()
                return await super().play_track(other, begin, end, *arguments, **options)
            if is_greeting(track):
                await self._after_greeting()
                return None
            if self.fetch("quiz"):
                break
            if tell := getattr(self.client, "left_out", None):
                await tell(self, track)
            if not self.queue:
                break
            track = self.queue.pop(random.randrange(len(self.queue)) if self.shuffle else 0)  # NOSONAR: not a secret
            start_time = end_time = MISSING
            self._last_position = 0
            if not youtube.needs_replacement(track):
                self._asked_at = time.monotonic()
                return await super().play_track(track, start_time, end_time, *arguments, **options)
        await self.stop()
        if not self.queue and not self.fetch("quiz"):
            self.client._dispatch_event(lavalink.QueueEndEvent(self))
        return None

    async def handle_event(self, event: lavalink.Event) -> None:
        """Play the next song at the end of one. A song that broke off is replaced if possible."""
        with seats.acting(getattr(self.client, "seat", None)):
            await self._handle_event(event)

    async def _handle_event(self, event: lavalink.Event) -> None:
        ended = isinstance(event, TrackEndEvent)
        if isinstance(event, (TrackEndEvent, TrackStuckEvent)) and is_greeting(event.track):
            if not ended or event.reason.may_start_next():
                await self._after_greeting()
            return
        if isinstance(event, TrackStuckEvent) or (ended and event.reason is EndReason.LOAD_FAILED):
            rescue = getattr(self.client, "rescue", None)
            if event.track is not None and rescue and rescue(self, event.track):
                return
        elif ended and event.track is not None and event.reason is EndReason.FINISHED:
            for note in ("continues", "tried", "first", "place"):
                event.track.extra.pop(note, None)
            self.store("failures", 0)
        await super().handle_event(event)

    async def skip(self) -> None:
        """Play the next song. With a song on repeat, ``play`` alone would start the same one again."""
        if self.greeting:  # nobody wants to lose the song behind it
            await self._after_greeting()
            return
        if self.loop != self.LOOP_SINGLE:
            await super().skip()
            return
        self.loop = self.LOOP_NONE
        try:
            await super().skip()
        finally:
            if self.loop == self.LOOP_NONE:  # unless somebody chose another mode meanwhile
                self.loop = self.LOOP_SINGLE
