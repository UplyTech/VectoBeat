"""Remembers which message belongs to which server."""

from __future__ import annotations

import json
from typing import Any, Optional

import discord

from src.services import seats
from src.services.player_message.common import logger
from src.services.player_message.shown import Shown
from src.utils.part import Part


class Remembering(Part):
    """Remembers which message belongs to which server."""

    @staticmethod
    def _key(guild_id: int) -> str:
        return f"player:message:{seats.place(guild_id)}"

    async def _known(self, guild_id: int) -> Optional[Shown]:
        """Return the last message, also the one from before a restart."""
        if guild_id in self._shown:
            return self._shown[guild_id]
        try:
            stored = await self.bot.playlist_service._redis.get(self._key(guild_id))
        except Exception:
            return None
        if not stored:
            return None
        place = json.loads(stored)
        return Shown(int(place["channel"]), int(place["message"]))

    async def owns(self, guild_id: int, message_id: int) -> bool:
        shown = await self._known(guild_id)
        return shown is not None and shown.message_id == message_id

    async def _forget(self, guild_id: int) -> None:
        self._shown.pop(guild_id, None)
        try:
            await self.bot.playlist_service._redis.delete(self._key(guild_id))
        except Exception as exc:
            logger.debug("Place of the player message not removed: %r", exc)

    async def _remove(self, guild: Any, shown: Optional[Shown]) -> None:
        if shown is None:
            return
        await self._forget(guild.id)
        message = self._message(guild, shown)
        if message:
            try:
                await message.delete()
            except discord.HTTPException as exc:
                logger.debug("Old player message not deleted: %s", exc)
