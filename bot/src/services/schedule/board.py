"""What the page for the schedule shows and saves."""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict, List, Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import discord

from src.services.guild_options_service import zone_of
from src.services.panel_errors import PanelError
from src.services.schedule.common import EVENTS_SHOWN, MAX_REMINDER, SCHEDULE_LIMIT
from src.services.schedule.times import clock_time
from src.utils.part import Part


class ScheduleBoard(Part):
    """What the page for the schedule shows and saves."""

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
