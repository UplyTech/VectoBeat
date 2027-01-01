"""The songs that were played."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any, Dict, List

import discord
import lavalink
from redis import RedisError

from src.services.panel.common import HISTORY_LENGTH, _track
from src.utils.part import Part
from src.utils.tracks import continues


class PanelHistory(Part):
    """The songs that were played."""

    # ------------------------------------------------------------------ history
    @lavalink.listener(lavalink.events.TrackStartEvent)
    async def on_track_start(self, event: lavalink.events.TrackStartEvent) -> None:
        entry = _track(getattr(event, "track", None))
        # The songs of a quiz are nobody's wish, and the website must not show the answer.
        if entry is None or getattr(event.player, "fetch", lambda _key: None)("quiz"):
            return
        guild_id = int(event.player.guild_id)
        now = datetime.now(timezone.utc)
        # "encoded" lets a playlist be made of an evening without searching every song again.
        entry.update({"playedAt": now.isoformat(), "encoded": getattr(event.track, "track", None), "identifier": getattr(event.track, "identifier", None)})
        key = f"panel:history:{guild_id}"
        try:
            await self.stats.started(guild_id, entry, now, again=continues(event.track))
            if continues(event.track):
                return
            await self._redis.lpush(key, json.dumps(entry))
            await self._redis.ltrim(key, 0, HISTORY_LENGTH - 1)
        except RedisError as exc:
            self.logger.debug("History entry not stored: %s", exc)

    @lavalink.listener(lavalink.events.TrackEndEvent)
    async def on_track_end(self, event: lavalink.events.TrackEndEvent) -> None:
        try:
            await self.stats.ended(int(event.player.guild_id))
        except RedisError as exc:
            self.logger.debug("Playing time not stored: %s", exc)

    async def stored_history(self, guild_id: int) -> List[Dict[str, Any]]:
        """Return the last songs of a server, newest first."""
        rows = await self._redis.lrange(f"panel:history:{guild_id}", 0, HISTORY_LENGTH - 1)
        return [json.loads(row) for row in rows]

    async def _history(self, guild: discord.Guild, _data: Dict[str, Any]) -> List[Dict[str, Any]]:
        entries = [
            {key: value for key, value in entry.items() if key not in ("encoded", "identifier")}
            for entry in await self.stored_history(guild.id)
        ]
        people = await self._look_up(guild, filter(None, (self._user_id(entry.get("requester")) for entry in entries)))
        for entry in entries:
            entry["requesterName"] = people.get(self._user_id(entry.get("requester")), {}).get("name")
        return entries
