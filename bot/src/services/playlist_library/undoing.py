"""Delete and take back."""

from __future__ import annotations

import json
import uuid
from typing import Any, Dict

import discord

from src.services.panel_errors import PanelError
from src.services.playlist_library.common import UNDO_SECONDS
from src.services.playlist_service import PlaylistService
from src.utils.part import Part


class Undoing(Part):
    """Delete and take back."""

    async def _remember(self, guild_id: int, **step: Any) -> str:
        """Keep the way back for a while. Returns the token for ``playlist-undo``."""
        token = uuid.uuid4().hex
        await self._redis.set(f"panel:playlist-undo:{guild_id}:{token}", json.dumps(step), ex=UNDO_SECONDS)
        return token

    async def delete(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        name = self.panel._name(data).lower()
        raw = await self._take(PlaylistService._key(guild.id, name))
        if not raw:
            raise PanelError("playlist_missing", 404)
        return {"undo": await self._remember(guild.id, op="restore", name=name, raw=raw)}

    async def undo(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Take one change back. What others have done since stays."""
        raw = await self._take(f"panel:playlist-undo:{guild.id}:{str(data.get('undo') or '')[:32]}")
        if not raw:
            raise PanelError("undo_gone")
        step = json.loads(raw)
        by = {"actorId": data.get("actorId")}
        if step["op"] == "restore":
            if not await self._redis.set(PlaylistService._key(guild.id, step["name"]), step["raw"], nx=True):
                raise PanelError("playlist_exists")
        elif step["op"] == "insert":
            def insert(playlist: Dict[str, Any]) -> None:
                for entry in step["songs"]:
                    places = {song["id"]: place for place, song in enumerate(playlist["tracks"])}
                    playlist["tracks"].insert(places.get(entry["before"], len(places)), entry["song"])
                self._changed(playlist, by, "restored", len(step["songs"]))

            await self._change(guild.id, step["name"], insert)
        else:
            await self.edit(guild, {**step, **by})
        return {"name": (step.get("title") or step["name"]).lower()}
