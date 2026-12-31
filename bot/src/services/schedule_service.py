"""Music by the clock: playlists at a fixed time, reminders, server events and a quieter night.

Times are wall-clock times in the time zone of the server. Each start is worked out as one
point in time, so a change to or from daylight saving neither skips nor doubles it.
"""

from __future__ import annotations

import json
import logging
import uuid
from datetime import date, datetime, time, timedelta, timezone
from typing import Any, Dict, Iterator, List, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import discord
from redis import RedisError

from src.services import seats
from src.services.guild_options_service import GuildOptions, zone_of
from src.services.panel_errors import PanelError
from src.services.playlist_service import PlaylistStorageError
from src.services.volume_service import quieter
from src.utils.cards import plain
from src.utils.i18n import guild_language, t

SCHEDULE_LIMIT = 25
MAX_REMINDER = 24 * 60
# A start is still made up for if the bot was busy or restarting for this long.
START_WINDOW = timedelta(minutes=2)
EVENT_WINDOW = timedelta(minutes=10)
MARKER_SECONDS = 3 * 24 * 3600
EVENTS_SHOWN = 10


def clock_time(value: Any) -> str:
    """Return ``HH:MM`` or refuse the value."""
    try:
        return datetime.strptime(str(value), "%H:%M").strftime("%H:%M")
    except ValueError as exc:
        raise PanelError("invalid_time", 400) from exc


def start_of(day: date, clock: str, zone: ZoneInfo) -> datetime:
    """Return when it is ``clock`` on ``day``, in UTC.

    A time that is skipped in spring counts by the clock of before, 02:30 becomes 03:30.
    A time that comes twice in autumn means the first one.
    """
    return datetime.combine(day, time.fromisoformat(clock), zone).astimezone(timezone.utc)


def starts(entry: Dict[str, Any], zone: ZoneInfo, now: datetime) -> Iterator[datetime]:
    """Yield the starts of an entry around ``now``, from yesterday to the day after tomorrow."""
    today = now.astimezone(zone).date()
    for offset in range(-1, 3):
        day = today + timedelta(days=offset)
        if day.weekday() in entry["days"]:
            yield start_of(day, entry["time"], zone)


def is_night(clock: str, begin: str, end: str) -> bool:
    return begin <= clock < end if begin <= end else clock >= begin or clock < end


class ScheduleService:
    """Entries and options of the schedule, and the work of every minute."""

    def __init__(self, panel: Any) -> None:
        self.panel = panel
        self.bot = panel.bot
        self.logger = logging.getLogger("VectoBeat.Schedule")
        self.actions = {
            "schedule": self.entries,
            "schedule-board": self.board,
            "schedule-save": self.save,
            "schedule-delete": self.delete,
            "schedule-options": self.save_options,
        }

    @property
    def _redis(self) -> Any:
        return self.panel._redis

    @property
    def options(self) -> GuildOptions:
        return GuildOptions(self._redis)

    @staticmethod
    def _key(guild_id: int) -> str:
        return f"panel:schedule:{guild_id}"

    # ------------------------------------------------------------------ what the page shows
    async def entries(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        rows = await self._redis.hvals(self._key(guild.id))
        return sorted((json.loads(row) for row in rows), key=lambda entry: (entry["time"], entry["id"]))

    async def board(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Return everything the page needs, with what is wrong with an entry."""
        entries = await self.entries(guild, data)
        options = await self.options.get(guild.id)
        lengths = await self.panel.library.lengths(guild.id)
        voice = {str(channel.id) for channel in guild.voice_channels}
        texts = self.panel.text_channels(guild)
        writable = {channel["id"] for channel in texts}
        for entry in entries:
            remind = entry.get("remind")
            problem = None
            if entry["playlist"].lower() not in lengths:
                problem = "playlist_gone"
            elif entry["channelId"] not in voice:
                problem = "channel_gone"
            elif remind and remind["channelId"] not in writable:
                problem = "reminder_gone"
            entry.update({"problem": problem, "duration": lengths.get(entry["playlist"].lower(), 0)})
        return {
            "entries": entries,
            "timezone": options["timezone"] or next((entry.get("timezone") for entry in entries), None),
            "night": options["night"],
            "events": {**options["events"], "upcoming": self._upcoming(guild)},
            "playlists": sorted(lengths),
            "voiceChannels": [{"id": str(channel.id), "name": channel.name} for channel in guild.voice_channels],
            "textChannels": texts,
        }

    @staticmethod
    def _voice_events(guild: discord.Guild) -> List[discord.ScheduledEvent]:
        """Events in a voice channel that are planned or already running."""
        open_states = (discord.EventStatus.scheduled, discord.EventStatus.active)
        return sorted(
            (event for event in guild.scheduled_events
             if event.entity_type is discord.EntityType.voice and event.channel_id and event.status in open_states),
            key=lambda event: event.start_time,
        )

    def _upcoming(self, guild: discord.Guild) -> List[Dict[str, Any]]:
        return [
            {
                "id": str(event.id),
                "name": event.name,
                "start": event.start_time.isoformat(),
                "end": event.end_time.isoformat() if event.end_time else None,
                "channelId": str(event.channel_id),
            }
            for event in self._voice_events(guild)[:EVENTS_SHOWN]
        ]

    # ------------------------------------------------------------------ changes
    def _reminder(self, guild: discord.Guild, value: Any) -> Optional[Dict[str, Any]]:
        if not isinstance(value, dict):
            return None
        minutes = int(value.get("minutes") or 0)
        if not 1 <= minutes <= MAX_REMINDER:
            raise PanelError("invalid_time", 400)
        self.panel.check_text_channel(guild, value.get("channelId"))
        return {"minutes": minutes, "channelId": str(value["channelId"])}

    async def save(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store a new or changed entry. A deleted one comes back when it is saved with its old ID."""
        key = self._key(guild.id)
        entry_id = str(data.get("id") or uuid.uuid4().hex[:12])[:12]
        if not await self._redis.hexists(key, entry_id) and await self._redis.hlen(key) >= SCHEDULE_LIMIT:
            raise PanelError("schedule_full")
        days = sorted({int(day) for day in data.get("days", []) if str(day) in "0123456" and str(day)})
        clock = clock_time(data.get("time"))
        channel_id = str(data.get("channelId") or "")
        if not days or not any(str(channel.id) == channel_id for channel in guild.voice_channels):
            raise PanelError("schedule_incomplete", 400)
        zone = (await self.options.get(guild.id))["timezone"]
        if zone is None:
            zone = self._zone_name(data.get("timezone") or zone_of(None))
            await self.options.save(guild.id, timezone=zone)
        entry = {
            "id": entry_id,
            "playlist": self.panel._name({"name": data.get("playlist")}),
            "days": days,
            "time": clock,
            "timezone": zone,
            "channelId": channel_id,
            "enabled": bool(data.get("enabled", True)),
            "remind": self._reminder(guild, data.get("remind")),
        }
        await self._redis.hset(key, entry_id, json.dumps(entry))
        return entry

    async def delete(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        await self._redis.hdel(self._key(guild.id), str(data.get("id") or ""))

    async def playlist_renamed(self, guild_id: int, old: str, new: str) -> None:
        """Keep the entries working when their playlist gets another name."""
        for row in await self._redis.hvals(self._key(guild_id)):
            entry = json.loads(row)
            if entry["playlist"].lower() == old.lower():
                await self._redis.hset(self._key(guild_id), entry["id"], json.dumps({**entry, "playlist": new}))
        events = (await self.options.get(guild_id))["events"]
        if (events["playlist"] or "").lower() == old.lower():
            await self.options.save(guild_id, events={**events, "playlist": new})

    @staticmethod
    def _zone_name(value: Any) -> str:
        try:
            return str(ZoneInfo(str(value)))
        except (ValueError, OSError, ZoneInfoNotFoundError) as exc:
            raise PanelError("invalid_time", 400) from exc

    async def save_options(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store time zone, night or events. A missing key stays as it is."""
        changes: Dict[str, Any] = {}
        if "timezone" in data:
            changes["timezone"] = self._zone_name(data["timezone"])
        if isinstance(data.get("night"), dict):
            night = data["night"]
            changes["night"] = {
                "on": bool(night.get("on")),
                "from": clock_time(night.get("from")),
                "to": clock_time(night.get("to")),
                "volume": max(1, min(100, int(night.get("volume", 30)))),
            }
        if isinstance(data.get("events"), dict):
            events = data["events"]
            playlist = self.panel._name({"name": events["playlist"]}) if events.get("playlist") else None
            changes["events"] = {"on": bool(events.get("on")), "playlist": playlist}
        if changes:
            await self.options.save(guild.id, **changes)
        return await self.options.get(guild.id)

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
