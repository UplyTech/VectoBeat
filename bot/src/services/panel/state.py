"""What the player page of the website shows."""

from __future__ import annotations

from typing import Any, Dict

import discord
from redis import RedisError

from src.services import seats
from src.services.first_song_service import celebrated
from src.services.panel.common import LABELS, LOOP_MODES, _track
from src.services.panel_errors import PanelError as PanelError
from src.utils.part import Part
from src.utils.tracks import visible_song


class State(Part):
    """What the player page of the website shows."""

    async def _publish(self, player: Any, reason: str) -> None:
        sync = getattr(self.bot, "queue_sync", None)
        if sync:
            await sync.publish_state(player.guild_id, player, reason)
        if session := getattr(self.bot, "session", None):
            session.changed(player.guild_id)

    # ------------------------------------------------------------------ player
    async def _state(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        player = self._find(guild)
        connected = player is not None and getattr(player, "is_connected", False)
        channel_id = str(player.channel_id) if connected and player.channel_id else None
        modes = {value: key for key, value in LOOP_MODES.items()}
        now_playing = _track(visible_song(player)) if connected else None
        queue = [entry for entry in (_track(track) for track in list(player.queue)[:200]) if entry] if connected else []
        channels = self._channels(guild)

        # Who listens, and who wished for which song.
        songs = ([now_playing] if now_playing else []) + queue
        here = next((channel for channel in guild.voice_channels if str(channel.id) == channel_id), None)
        voices = [user_id for user_id in getattr(here, "voice_states", {}) if user_id not in seats.own_ids(self.bot)]
        people = await self._look_up(guild, [*voices, *filter(None, (self._user_id(song["requester"]) for song in songs))])
        for song in songs:
            song["requesterName"] = people.get(self._user_id(song["requester"]), {}).get("name")
        listeners = [
            {"id": str(user_id), "name": person["name"], "avatar": person["avatar"]}
            for user_id, person in ((user_id, people.get(user_id, {"name": None, "avatar": None, "bot": False})) for user_id in voices)
            if not person["bot"]
        ]
        for channel in channels:
            if voices and channel["id"] == channel_id:
                channel["listeners"] = len(listeners)
        return {
            "connected": connected,
            "channelId": channel_id,
            "channels": channels,
            "listeners": listeners,
            "players": self.bot.extras.board(guild) if seats.extras(self.bot) else [],
            "label": await self._stored_label(guild),
            "firstSong": await celebrated(self._redis, guild.id),
            "sound": (player.fetch("panel_sound") or "off") if connected else "off",
            "volumeChosen": bool(self.bot.profile_manager.get(guild.id).volume_chosen),
            "paused": bool(player.paused) if connected else False,
            "volume": int(player.volume) if connected else None,
            "loop": modes.get(int(getattr(player, "loop", 0) or 0), "off") if connected else "off",
            "position": int(player.position or 0) if now_playing else 0,
            "nowPlaying": now_playing,
            "queue": queue,
            "queueLength": len(player.queue) if connected else 0,
        }

    async def _lyrics(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        """Lines with their time in the song. No lines means that nobody has written them down yet."""
        track = self._player(guild, playing=True).current
        found = await self.bot.lyrics_service.fetch(
            title=track.title, artist=track.author, duration_ms=int(track.duration or 0) or None
        )
        return {
            "title": track.title,
            "source": found["source"] if found else None,
            "url": found["provider_url"] if found else None,
            "lines": [{"at": line["timestamp"], "text": line["text"]} for line in found["lines"]] if found else [],
        }

    async def _stored_label(self, guild: discord.Guild) -> str:
        """Picture in the middle of the record. The player also works while Redis is away."""
        try:
            label = await self._redis.hget(f"panel:look:{guild.id}", "label")
        except RedisError:
            label = None
        return label if label in LABELS else LABELS[0]

    async def _label(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        if data.get("value") not in LABELS:
            raise PanelError("invalid_mode", 400)
        await self._redis.hset(f"panel:look:{guild.id}", "label", data["value"])
