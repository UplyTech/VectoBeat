"""The buttons of the player."""

from __future__ import annotations

from typing import Any, Dict

import discord
import lavalink

from src.services import seats
from src.services.lavalink.client import LavalinkVoiceClient
from src.services.panel.common import LOOP_MODES, SOUNDS
from src.services.panel_errors import PanelError as PanelError
from src.services.profile_service import start_volume
from src.utils.part import Part


class PanelPlayer(Part):
    """The buttons of the player."""

    async def _connect(self, guild: discord.Guild, channel_id: Any) -> Any:
        """Use the running player, or join the chosen channel, the usual one or the fullest one."""
        player = self._find(guild)
        if player is not None and getattr(player, "is_connected", False):
            return player
        channels = list(guild.voice_channels)
        channel = next((entry for entry in channels if str(entry.id) == str(channel_id)), None)
        if channel is None:
            wanted = str(self.bot.profile_manager.get(guild.id).home_channel_id)
            home = next((entry for entry in channels if str(entry.id) == wanted), None)
            # Where another bot of ours already plays, a second one would only be noise.
            taken = {row["channelId"] for row in self.bot.extras.board(guild)} if seats.extras(self.bot) else set()
            occupied = [entry for entry in channels if self._listeners(entry) and str(entry.id) not in taken]
            channel = home if home in occupied else max(occupied, key=self._listeners, default=home)
        if channel is None:
            raise PanelError("no_voice_channel")
        channel = seats.channel_here(channel)
        rights = channel.permissions_for(seats.here(guild).me)
        if not (rights.connect and rights.speak):
            raise PanelError("missing_permission")
        await channel.connect(cls=LavalinkVoiceClient, self_deaf=True)
        player = self.bot.lavalink.player_manager.create(guild.id)
        await player.set_volume(start_volume(self.bot, guild.id))
        return player

    async def _sound(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        mode = str(data.get("mode"))
        if mode != "off" and mode not in SOUNDS:
            raise PanelError("invalid_mode", 400)
        player = self._player(guild)
        if mode == "off":
            await player.remove_filter(lavalink.Equalizer)
        else:
            await player.set_filter(lavalink.Equalizer(list(SOUNDS[mode])))
        # The mastering of the server uses the same filter. The next song sets it again.
        player.store("adaptive_mastering_enabled", None if mode == "off" else self.bot.profile_manager.get(guild.id).adaptive_mastering)
        player.store("panel_sound", mode)
        await self._publish(player, "sound")

    async def _channel(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        channel = next((entry for entry in guild.voice_channels if str(entry.id) == str(data.get("channelId"))), None)
        if channel is None:
            raise PanelError("channel_missing")
        guild = seats.here(guild)
        rights = channel.permissions_for(guild.me)
        if not (rights.connect and rights.speak):
            raise PanelError("missing_permission")
        await guild.change_voice_state(channel=channel, self_deaf=True)
        await self._publish(player, "channel")

    async def _pause(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild, playing=True)
        await player.set_pause(True)
        await self._publish(player, "paused")

    async def _resume(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild, playing=True)
        await player.set_pause(False)
        await self._publish(player, "resumed")

    async def _check_skip(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        """Hold team members of the panel to the server's rule. Who manages the server may always skip."""
        if not data.get("teamMember"):
            return
        mode = await self.bot.server_settings.skip_mode(guild.id)
        if mode not in ("vote", "dj"):
            return
        user_id = int(data.get("actorId") or 0)
        try:
            member = guild.get_member(user_id) or await guild.fetch_member(user_id)
        except discord.HTTPException:
            member = None
        if member is None or not self.bot.dj_permissions.is_dj(guild.id, member):
            raise PanelError("skip_by_vote" if mode == "vote" else "skip_dj_only", 403)

    async def _skip(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        await self._check_skip(guild, data)
        player = self._player(guild, playing=True)
        await player.skip()
        await self._publish(player, "skipped")

    async def _stop(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild)
        if quiz := player.fetch("quiz"):
            quiz.end(restore=False)
        player.queue.clear()
        await player.stop()
        if session := getattr(self.bot, "session", None):
            session.stopped(player)
        await self._publish(player, "stopped")

    async def _volume(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        await player.set_volume(max(0, min(200, int(data.get("value", 100)))))
        await self._publish(player, "volume")

    async def _seek(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild, playing=True)
        await player.seek(max(0, min(int(data.get("position", 0)), int(player.current.duration or 0))))

    async def _loop(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        mode = LOOP_MODES.get(str(data.get("mode")))
        if mode is None:
            raise PanelError("invalid_mode", 400)
        self._player(guild).set_loop(mode)
