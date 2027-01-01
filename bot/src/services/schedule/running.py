"""Starts what is due."""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any, Dict, Optional

import discord
from redis import RedisError

from src.services import seats
from src.services.guild_options_service import zone_of
from src.services.panel_errors import PanelError
from src.services.playlists.errors import PlaylistStorageError
from src.services.schedule.common import MARKER_SECONDS
from src.services.schedule.times import EVENT_WINDOW, START_WINDOW, is_night, starts
from src.services.volume_service import quieter
from src.utils.cards import plain
from src.utils.i18n import guild_language, t
from src.utils.part import Part


class ScheduleRunner(Part):
    """Starts what is due."""

    # ------------------------------------------------------------------ every minute
    async def _once(self, *parts: Any) -> bool:
        """True for the first caller. Several bot processes and quick loops share the marker."""
        marker = ":".join(("panel:ran", *map(str, parts)))
        return bool(await self._redis.set(marker, "1", nx=True, ex=MARKER_SECONDS))

    async def run(self, guild: discord.Guild, now: datetime) -> int:
        """Do what is due for one server. Returns how many playlists and events were started."""
        entries = await self.entries(guild, {})
        options = await self.options.get(guild.id)
        started = 0
        for entry in entries:
            if not entry["enabled"]:
                continue
            zone = zone_of(options["timezone"] or entry.get("timezone"))
            for start in starts(entry, zone, now):
                await self._remind(guild, entry, start, now)
                if timedelta(0) <= now - start < START_WINDOW and await self._once(guild.id, entry["id"], start.timestamp()):
                    started += await self._come(guild, entry["channelId"], entry["playlist"])
        if options["events"]["on"]:
            started += await self._join_events(guild, options["events"]["playlist"], now)
        await self._night(guild, options["night"], now.astimezone(zone_of(options["timezone"])).strftime("%H:%M"))
        return started

    async def _come(self, guild: discord.Guild, channel_id: str, playlist: Optional[str]) -> bool:
        """Join the channel and play. A silent bot changes over from another channel, a playing one stays.

        If VectoBeat plays elsewhere and a further bot is free, that one comes.
        """
        client = self.bot.lavalink.player_manager.get(guild.id)
        if client is not None and client.is_connected and client.current:
            seat = self.bot.extras.pick(guild, int(channel_id), starting=True, reserve=True) if seats.extras(self.bot) else None
            with seats.acting(seat):
                return await self._begin(guild, channel_id, playlist)
        return await self._begin(guild, channel_id, playlist)

    async def _begin(self, guild: discord.Guild, channel_id: str, playlist: Optional[str]) -> bool:
        try:
            player = await self.panel._connect(guild, channel_id)
            if not player.current and str(player.channel_id) != channel_id:
                await self.panel._channel(guild, {"channelId": channel_id})
            if playlist:
                await self.panel._playlist_load(guild, {"name": playlist, "channelId": channel_id})
            if connections := getattr(self.bot, "connections", None):
                connections.evening(guild, channel_id, playlist)
            return True
        except (PanelError, PlaylistStorageError, discord.DiscordException) as exc:
            self.logger.warning("Planned start failed for %s: %s", guild.id, exc)
            return False

    async def _remind(self, guild: discord.Guild, entry: Dict[str, Any], start: datetime, now: datetime) -> None:
        remind = entry.get("remind")
        if not remind or not timedelta(0) <= now - (start - timedelta(minutes=remind["minutes"])) < START_WINDOW:
            return
        if not await self._once(guild.id, entry["id"], "remind", start.timestamp()):
            return
        # Discord shows both times in the time zone of whoever reads them.
        moment = int(start.timestamp())
        text = t(
            "**{playlist}** starts {relative} in {channel}, at {time}.",
            guild_language(self.bot, guild),
            playlist=discord.utils.escape_markdown(entry["playlist"]),
            relative=f"<t:{moment}:R>",
            channel=f"<#{entry['channelId']}>",
            time=f"<t:{moment}:t>",
        )
        await self.panel.write(guild, remind["channelId"], view=plain(text))

    async def _join_events(self, guild: discord.Guild, playlist: Optional[str], now: datetime) -> int:
        """Come along to events of the server, as soon as they begin or when somebody starts them early."""
        joined = 0
        for event in self._voice_events(guild):
            begun = event.status is discord.EventStatus.active or now >= event.start_time
            if not begun or now - event.start_time >= EVENT_WINDOW:
                continue
            if await self._once(guild.id, "event", event.id, event.start_time.timestamp()):
                joined += await self._come(guild, str(event.channel_id), playlist)
        return joined

    async def _night(self, guild: discord.Guild, night: Dict[str, Any], clock: str) -> None:
        """Turn the music down at night and up again in the morning, unless somebody has touched the volume since."""
        player = self.panel._find(guild)
        if player is None or not getattr(player, "is_connected", False):
            return
        quiet = bool(night["on"]) and is_night(clock, night["from"], night["to"])
        if await quieter(player, "night", int(night["volume"]) if quiet else None):
            await self.panel._publish(player, "volume")

    async def run_all(self, now: datetime) -> int:
        """Look after every server. A problem with one of them does not stop the others."""
        started = 0
        for guild in list(self.bot.guilds):
            try:
                started += await self.run(guild, now)
            except RedisError:
                raise
            except Exception:
                self.logger.exception("Schedule failed for %s", guild.id)
        return started
