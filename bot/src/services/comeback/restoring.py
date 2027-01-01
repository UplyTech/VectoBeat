"""Lets the music go on after a restart."""

from __future__ import annotations

import asyncio
import json
from typing import Any, Dict

import discord

from src.services import seats
from src.services.bot_options import may_note, stays_connected
from src.services.comeback.common import BACK, CONNECT_SECONDS, logger
from src.services.lavalink.client import LavalinkVoiceClient
from src.utils.i18n import guild_language, t
from src.utils.part import Part
from src.utils.tracks import track_from_payload


def _track(stored: Dict[str, Any]) -> Any:
    return track_from_payload(stored, stored.get("requester"))


class Restoring(Part):
    """Lets the music go on after a restart."""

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
