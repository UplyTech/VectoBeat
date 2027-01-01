"""Sends songs to the services people have connected."""

from __future__ import annotations

import asyncio
import time
from collections import Counter
from typing import Any, Dict, Optional

import lavalink
from lavalink.events import TrackStartEvent

from src.services import seats
from src.services.connections.common import FOUR_MINUTES, LOOK_SECONDS, SHORTEST_MS
from src.utils.part import Part
from src.utils.tracks import continues


def enough(duration_ms: int) -> Optional[float]:
    """Return how many seconds of a song somebody has to hear, or None if it never counts."""
    return min(duration_ms / 2000, FOUR_MINUTES) if duration_ms >= SHORTEST_MS else None


class Scrobbling(Part):
    """Sends songs to the services people have connected."""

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
