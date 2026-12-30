"""After a restart the music goes on where it was.

Every few seconds the song, its position and the queue of each server go to Redis (``player:now:<server>``
and ``player:queue:<server>``). They are deleted when the music ends, and by themselves after 15 minutes.
"""

from __future__ import annotations

import asyncio
import json
import logging
import time
from typing import Any, Dict, List, Optional, Set

import discord

from src.services import seats
from src.services.bot_options import may_note, stays_connected
from src.services.lavalink_service import LavalinkVoiceClient, is_greeting
from src.utils.i18n import guild_language, mark, t
from src.utils.tracks import track_from_payload, track_payload

logger = logging.getLogger("VectoBeat.Comeback")

SAVE_SECONDS = 10
KEEP_SECONDS = 15 * 60
QUEUE_LENGTH = 1000
CONNECT_SECONDS = 5
BACK = mark("I was away for a moment. **{title}** goes on where it was.")
# What the services have noted on the player and need again.
KEPT = ("auto_volume", "panel_sound", "autoplay_enabled")


def _song(track: Any) -> Dict[str, Any]:
    return {**track_payload(track), "requester": getattr(track, "requester", None)}


def _track(stored: Dict[str, Any]) -> Any:
    return track_from_payload(stored, stored.get("requester"))


class Comeback:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self.closing = False
        self._task: Optional[asyncio.Task[None]] = None
        self._saved: Set[int] = set()
        self._queues: Dict[int, List[int]] = {}

    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    @staticmethod
    def _keys(guild_id: int) -> tuple[str, str]:
        place = seats.place(guild_id)
        return f"player:now:{place}", f"player:queue:{place}"

    # ------------------------------------------------------------------ keeping
    async def save(self, player: Any) -> None:
        """Note what is playing. A quiz and a radio station have no place to go back to, the station only starts again."""
        track, guild_id = player.current, player.guild_id
        if track is None or not player.is_connected or player.fetch("quiz") or is_greeting(track):
            return
        now_key, queue_key = self._keys(guild_id)
        state = {
            "voice": str(player.channel_id),
            "text": str(getattr(player, "text_channel_id", None) or ""),
            "song": _song(track),
            "position": 0 if getattr(track, "is_stream", False) else int(player.position or 0),
            # Paused because nobody was there is not a pause somebody wanted.
            "paused": bool(player.paused) and not player.fetch("paused_alone"),
            "volume": int(player.volume),
            "loop": int(getattr(player, "loop", 0) or 0),
            "kept": {name: value for name in KEPT if (value := player.fetch(name)) is not None},
        }
        await self._redis.set(now_key, json.dumps(state), ex=KEEP_SECONDS)
        self._saved.add(guild_id)
        queue = list(player.queue)[:QUEUE_LENGTH]
        order = [id(entry) for entry in queue]
        if self._queues.get(guild_id) == order and await self._redis.expire(queue_key, KEEP_SECONDS):
            return
        await self._redis.set(queue_key, json.dumps([_song(entry) for entry in queue]), ex=KEEP_SECONDS)
        self._queues[guild_id] = order

    async def save_all(self) -> None:
        players = list(self.bot.lavalink.player_manager.players.values())
        for player in players:
            await self.save(player)
        for guild_id in self._saved - {player.guild_id for player in players if player.current is not None}:
            await self.forget(guild_id)

    async def forget(self, guild_id: int) -> None:
        """The music is over. While the bot shuts down, leaving the channel does not count as that."""
        if self.closing:
            return
        self._saved.discard(guild_id)
        self._queues.pop(guild_id, None)
        try:
            await self._redis.delete(*self._keys(guild_id))
        except Exception as exc:
            logger.warning("Old place of guild %s not removed: %r", guild_id, exc)

    # ------------------------------------------------------------------ coming back
    async def restore(self, guild: Any) -> bool:
        """Join again and go on. Nothing happens if nobody is there any more or somebody was faster."""
        now_key, queue_key = self._keys(guild.id)
        stored, waiting = await self._redis.get(now_key), await self._redis.get(queue_key)
        if not stored:
            return False
        state = json.loads(stored)
        channel = guild.get_channel(int(state["voice"])) if str(state["voice"]).isdigit() else None
        track = _track(state["song"])
        player = self.bot.lavalink.player_manager.get(guild.id)
        if channel is None or track is None or (player and player.is_connected):
            await self.forget(guild.id)
            return False
        listeners = set(channel.voice_states) - seats.own_ids(self.bot)
        channel = seats.channel_here(channel)
        rights = channel.permissions_for(seats.here(guild).me)
        if not (rights.connect and rights.speak) or not (listeners or await stays_connected(self.bot, guild.id)):
            await self.forget(guild.id)
            return False
        await asyncio.wait_for(channel.connect(cls=LavalinkVoiceClient, self_deaf=True), CONNECT_SECONDS)
        player = self.bot.lavalink.player_manager.get(guild.id)
        player.text_channel_id = int(state["text"]) if state["text"].isdigit() else None
        for name, value in state["kept"].items():
            player.store(name, value)
        player.queue[:] = [entry for entry in map(_track, json.loads(waiting or "[]")) if entry]
        await player.set_volume(int(state["volume"]))
        track.extra["continues"] = True
        position = int(state["position"])
        await player.play(track, **({"start_time": position} if 0 < position < track.duration else {}))
        player.loop = state["loop"]
        if state["paused"]:
            await player.set_pause(True)
        await self._tell(guild, player, track)
        return True

    async def _tell(self, guild: Any, player: Any, track: Any) -> None:
        channel = self.bot.session.messages.channel_for(player)
        if channel and await may_note(self.bot, guild.id, "trouble"):
            title = discord.utils.escape_markdown(str(track.title))[:200]
            await self.bot.troubles.note(guild.id, channel, t(BACK, guild_language(self.bot, guild), title=title))

    async def restore_all(self) -> int:
        back = 0
        for guild in list(self.bot.guilds):
            try:
                back += await self.restore(guild)
            except Exception:
                logger.exception("The music of guild %s did not come back", guild.id)
        return back

    # ------------------------------------------------------------------ by itself
    async def start(self) -> None:
        if self._task is None:
            self._task = asyncio.create_task(self._run())

    async def _run(self) -> None:
        await self.bot.wait_until_ready()
        began = time.monotonic()
        if back := await self.restore_all():
            logger.info("The music goes on on %s server(s), after %.1fs.", back, time.monotonic() - began)
        while True:
            await asyncio.sleep(SAVE_SECONDS)
            try:
                await self.save_all()
            except Exception as exc:
                logger.warning("The place in the music was not saved: %r", exc)

    async def close(self) -> None:
        """Save once more, right before the bot leaves the voice channels."""
        self.closing = True
        if self._task is None:
            return
        self._task.cancel()
        self._task = None
        try:
            for player in list(self.bot.lavalink.player_manager.players.values()):
                await self.save(player)
        except Exception as exc:
            logger.warning("The place in the music was not saved: %r", exc)
