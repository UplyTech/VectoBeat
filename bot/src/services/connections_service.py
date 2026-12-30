"""Tells the website about songs, for people and servers that have connected something there.

Last.fm and ListenBrainz want to know what somebody has heard, Twitch what is playing, and some phones that
the own song is next or an evening begins. The keys stay on the website. It names the accounts that want
something, and only for those anything is sent. Nobody else's ID or song leaves the bot.
"""

from __future__ import annotations

import asyncio
import logging
import time
from collections import Counter
from typing import Any, Dict, FrozenSet, List, Optional, Set

import aiohttp
import lavalink
from lavalink.events import TrackStartEvent

from src.configs.schema import ControlPanelAPIConfig
from src.services import seats
from src.utils.tracks import continues

logger = logging.getLogger("VectoBeat.Connections")

ASK_SECONDS = 120.0
SEND_SECONDS = 5.0
OUTBOX = 200
AT_ONCE = 100
# When a song counts as heard: half of it or four minutes, whichever comes first. Shorter ones never count.
SHORTEST_MS = 30_000
FOUR_MINUTES = 240.0
LOOK_SECONDS = 15.0


def enough(duration_ms: int) -> Optional[float]:
    """Return how many seconds of a song somebody has to hear, or None if it never counts."""
    return min(duration_ms / 2000, FOUR_MINUTES) if duration_ms >= SHORTEST_MS else None


class Connections:
    def __init__(self, bot: Any, api: ControlPanelAPIConfig) -> None:
        self.bot = bot
        self.api = api
        self._session: Optional[aiohttp.ClientSession] = None
        self._tasks: Set[asyncio.Task[Any]] = set()
        self._listening: Dict[Any, asyncio.Task[None]] = {}
        self._outbox: List[Dict[str, Any]] = []
        self.listeners: FrozenSet[int] = frozenset()
        self.next: FrozenSet[int] = frozenset()
        self.twitch: FrozenSet[int] = frozenset()
        self.evenings: FrozenSet[int] = frozenset()

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        if not self.api.enabled or not self.api.base_url or self._session:
            return
        self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=max(5, self.api.timeout_seconds)))
        if client := getattr(self.bot, "lavalink", None):
            client.add_event_hooks(self)
        self._keep(self._loop())

    async def close(self) -> None:
        for task in [*self._tasks, *self._listening.values()]:
            task.cancel()
        if self._session:
            await self._session.close()
            self._session = None

    def _keep(self, work: Any) -> asyncio.Task[Any]:
        task = asyncio.ensure_future(work)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return task

    async def _loop(self) -> None:
        asked = float("-inf")
        while True:
            try:
                if time.monotonic() - asked >= ASK_SECONDS:
                    asked = time.monotonic()
                    await self.refresh()
                await self.flush()
            except Exception:
                logger.exception("Talking to the website about connections failed")
            await asyncio.sleep(SEND_SECONDS)

    # ------------------------------------------------------------------ the website
    async def _request(self, method: str, body: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        """Return the answer, or None if there was none."""
        if not self._session:
            return None
        headers = {"Authorization": f"Bearer {self.api.api_key}"} if self.api.api_key else {}
        url = f"{str(self.api.base_url).rstrip('/')}/api/bot/connections"
        try:
            async with self._session.request(method, url, json=body, headers=headers) as answer:
                result = await answer.json(content_type=None)
                if answer.status < 400 and isinstance(result, dict):
                    return result
                logger.debug("The website refused connections: %s", answer.status)
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as exc:
            logger.debug("The website did not answer about connections: %r", exc)
        return None

    async def refresh(self) -> None:
        """Ask who wants something. Without an answer the last list stays."""
        answer = await self._request("GET")
        if answer is None:
            return
        for name in ("listeners", "next", "twitch", "evenings"):
            setattr(self, name, frozenset(int(entry) for entry in answer.get(name) or [] if str(entry).isdigit()))

    async def flush(self) -> None:
        batch = self._outbox[:AT_ONCE]
        if batch and await self._request("POST", {"events": batch}) is not None:
            del self._outbox[: len(batch)]

    def _send(self, kind: str, **data: Any) -> None:
        self._outbox.append({"kind": kind, **data})
        del self._outbox[:-OUTBOX]  # the website was away for long, old news help nobody

    # ------------------------------------------------------------------ what happens
    @lavalink.listener(TrackStartEvent)
    async def on_track_start(self, event: TrackStartEvent) -> None:
        self.started(event.player, event.track)

    def started(self, player: Any, track: Any) -> None:
        key = seats.place(player.guild_id)
        if player.fetch("quiz") or getattr(track, "is_stream", False):
            if running := self._listening.pop(key, None):
                running.cancel()
            return
        if not continues(track):
            if player.guild_id in self.twitch:
                self._send("playing", guildId=str(player.guild_id), **self._song(track))
            self._announce_next(player)
        running = self._listening.get(key)
        if continues(track) and running and not running.done():
            return  # the rest of a song that broke off or made room for a greeting
        if running:
            running.cancel()
        if self.listeners and (needed := enough(int(track.duration or 0))):
            self._listening[key] = asyncio.create_task(self._listen(player, track, needed))

    @staticmethod
    def _song(track: Any) -> Dict[str, Any]:
        return {"title": str(track.title), "author": str(track.author or ""), "source": getattr(track, "source_name", None)}

    def _announce_next(self, player: Any) -> None:
        following = player.queue[0] if player.queue else None
        person = int(getattr(following, "requester", None) or 0)
        if following is None or person not in self.next or following.extra.get("announced"):
            return
        following.extra["announced"] = True
        guild = self.bot.get_guild(player.guild_id)
        self._send("next", userId=str(person), guildId=str(player.guild_id), server=getattr(guild, "name", ""), title=str(following.title))

    def evening(self, guild: Any, channel_id: Any, playlist: Optional[str]) -> None:
        """The schedule has started something."""
        if guild.id in self.evenings:
            channel = guild.get_channel(int(channel_id))
            self._send("evening", guildId=str(guild.id), server=guild.name, channel=getattr(channel, "name", ""), playlist=playlist or "")

    # ------------------------------------------------------------------ who has heard it
    async def _listen(self, player: Any, track: Any, needed: float) -> None:
        """Count for everybody who wants it how long they were there while the song played."""
        began, heard, told = int(time.time()), Counter[int](), set()
        look = min(LOOK_SECONDS, needed / 4)
        first = getattr(track, "identifier", None)
        while True:
            await asyncio.sleep(look)
            playing = player.current
            if playing is None or not player.is_connected:
                return
            if playing.extra.get("greeting"):
                continue
            # A replacement from another source is the same song for the listeners.
            if getattr(playing.extra.get("first") or playing, "identifier", None) != first:
                return
            if player.paused:
                continue
            guild = self.bot.get_guild(player.guild_id)
            channel = guild.get_channel(int(player.channel_id)) if guild and player.channel_id else None
            for user_id in set(getattr(channel, "voice_states", {})) & self.listeners:
                heard[user_id] += 1
            ready = [user_id for user_id, times in heard.items() if times * look >= needed and user_id not in told]
            if ready:
                told.update(ready)
                self._send("heard", **self._song(track), duration=int(track.duration), startedAt=began, uri=getattr(track, "uri", None),
                           requester=str(getattr(track, "requester", None) or ""), listeners=[str(user_id) for user_id in ready])
