"""What the page for automatic rules shows and saves."""

from __future__ import annotations

import json
import time
import uuid
from typing import Any, Dict

from src.services.guild_options_service import GuildOptions
from src.services.panel_errors import PanelError
from src.services.rules.common import GAME_LENGTH, MATCHES, RULE_LIMIT, _key
from src.services.schedule.times import clock_time
from src.utils.moods import MOODS
from src.utils.part import Part


class RuleEditing(Part):
    """What the page for automatic rules shows and saves."""

    async def board(self, guild: Any, _data: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "rules": [{key: value for key, value in rule.items() if key != "made"} for rule in await self.of(guild.id)],
            "playlists": sorted(await self.panel.library.lengths(guild.id)),
            "timezone": (await GuildOptions(self._redis).get(guild.id))["timezone"],
            "seesGames": self.sees_games,
        }

    async def save(self, guild: Any, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store a new or changed rule. Parts that do not belong to it are left out."""
        when, then = str(data.get("when")), str(data.get("then"))
        if then not in MATCHES.get(when, ()):
            raise PanelError("rule_incomplete", 400)
        rule_id = str(data.get("id") or uuid.uuid4().hex[:12])[:12]
        stored = await self._redis.hget(_key(guild.id), rule_id)
        if not stored and await self._redis.hlen(_key(guild.id)) >= RULE_LIMIT:
            raise PanelError("rules_full")
        rule: Dict[str, Any] = {
            "id": rule_id, "when": when, "then": then, "enabled": data.get("enabled") is not False,
            "made": json.loads(stored)["made"] if stored else time.time(),
        }
        if when == "time":
            rule["at"] = clock_time(data.get("at"))
            if then == "quieter":
                rule["until"] = clock_time(data.get("until"))
                if rule["until"] == rule["at"]:
                    raise PanelError("invalid_time", 400)
        if when == "game":
            rule["game"] = str(data.get("game") or "").strip()[:GAME_LENGTH]
        if then == "playlist":
            rule["playlist"] = self.panel._name({"name": data.get("playlist")})
        elif then == "mood":
            if data.get("mood") not in MOODS:
                raise PanelError("invalid_mode", 400)
            rule["mood"] = data["mood"]
        elif then == "quieter":
            rule["volume"] = max(1, min(100, int(data.get("volume") or 40)))
        await self._redis.hset(_key(guild.id), rule_id, json.dumps(rule))
        self._known.pop(guild.id, None)
        return {key: value for key, value in rule.items() if key != "made"}

    async def delete(self, guild: Any, data: Dict[str, Any]) -> None:
        rule_id = str(data.get("id") or "")
        await self._redis.hdel(_key(guild.id), rule_id)
        self._known.pop(guild.id, None)
        await self._volume(guild, rule_id, None)

    async def playlist_renamed(self, guild_id: int, old: str, new: str) -> None:
        for rule in await self.of(guild_id):
            if (rule.get("playlist") or "").lower() == old.lower():
                await self._redis.hset(_key(guild_id), rule["id"], json.dumps({**rule, "playlist": new}))
        self._known.pop(guild_id, None)
