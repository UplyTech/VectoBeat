"""Music by the clock: playlists at a fixed time, reminders, server events and a quieter night.

Times are wall-clock times in the time zone of the server. Each start is worked out as one
point in time, so a change to or from daylight saving neither skips nor doubles it.
"""

from __future__ import annotations

import json
import logging
from typing import Any, Dict, List

import discord

from src.services.guild_options_service import GuildOptions
from src.services.schedule.board import ScheduleBoard
from src.services.schedule.running import ScheduleRunner


class ScheduleService(ScheduleBoard, ScheduleRunner):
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
