"""A few seconds of a song when somebody comes into the voice channel.

Two sides have to want it: the server with a rule (see rules_service.py), and the person, who picks
the song with ``/greeting set``. The song belongs to the person and holds on every server that has
switched greetings on. It is stored as ``panel:greeting:<user id>`` until the person deletes it.
"""

from __future__ import annotations

import asyncio
import json
import logging
from typing import Any, Dict, Optional

from src.utils.tracks import track_from_payload, track_payload

logger = logging.getLogger("VectoBeat.Greeting")

LONGEST_SECONDS = 5
# Whoever drops out and comes back is not greeted again.
PAUSE_SECONDS = 30 * 60
# The voice connection of the person needs a moment, otherwise they hear only the end.
SETTLE_SECONDS = 1.0
# Who has allowed the bot to react when they start a game, see rules_service.py.
GAME_CONSENT = "panel:games-consent"


def greeting_key(user_id: int) -> str:
    return f"panel:greeting:{int(user_id)}"


class Greetings:
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    # ------------------------------------------------------------------ the song of a person
    async def get(self, user_id: int) -> Optional[Dict[str, Any]]:
        """Return title, first second and length of the own greeting, or None."""
        stored = await self._redis.get(greeting_key(user_id))
        if not stored:
            return None
        entry = json.loads(stored)
        return {"title": entry["song"]["info"]["title"], "start": entry["start"], "seconds": entry["seconds"]}

    async def set(self, user_id: int, track: Any, start: int = 0, seconds: int = LONGEST_SECONDS) -> Dict[str, Any]:
        """Keep a song. A start behind its end begins at the last seconds instead."""
        seconds = max(1, min(LONGEST_SECONDS, int(seconds)))
        length = int(track.duration or 0) // 1000
        start = max(0, min(int(start), length - seconds))
        await self._redis.set(greeting_key(user_id), json.dumps({"song": track_payload(track), "start": start, "seconds": seconds}))
        return {"title": track.title, "start": start, "seconds": seconds}

    async def clear(self, user_id: int) -> None:
        await self._redis.delete(greeting_key(user_id))

    # ------------------------------------------------------------------ playing it
    async def greet(self, guild: Any, channel: Any, user_id: int) -> bool:
        """Play the song of this person if the bot is in the same channel. The music goes on afterwards."""
        stored = await self._redis.get(greeting_key(user_id))
        player = self.bot.lavalink.player_manager.get(guild.id)
        if not stored or not self._free(player, channel):
            return False
        entry = json.loads(stored)
        track = track_from_payload(entry["song"], user_id)
        allowed, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, [track] if track else [])
        if not allowed or not await self._redis.set(f"panel:ran:{guild.id}:greeting:{user_id}", "1", nx=True, ex=PAUSE_SECONDS):
            return False
        await asyncio.sleep(SETTLE_SECONDS)
        if user_id not in channel.voice_states or not self._free(player, channel):
            return False
        start = int(entry["start"]) * 1000
        length = min(LONGEST_SECONDS, int(entry["seconds"])) * 1000
        await player.greet(track, start, length)
        return True

    @staticmethod
    def _free(player: Any, channel: Any) -> bool:
        """Return whether the bot is there and nothing speaks against a short interruption."""
        return bool(player and player.is_connected and str(player.channel_id) == str(channel.id)
                    and not player.paused and not player.fetch("quiz") and not player.greeting and not player.starting)

