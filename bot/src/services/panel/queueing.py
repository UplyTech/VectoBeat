"""Changes the queue."""

from __future__ import annotations

import random
from typing import Any, Dict

import discord

from src.services.panel_errors import PanelError as PanelError
from src.utils.part import Part


class PanelQueue(Part):
    """Changes the queue."""

    async def _shuffle(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild)
        random.shuffle(player.queue)  # NOSONAR: order of songs, not a secret
        await self._publish(player, "shuffled")

    def _index(self, player: Any, value: Any) -> int:
        index = int(value)
        if not 0 <= index < len(player.queue):
            raise PanelError("queue_changed")
        return index

    async def _remove(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        index = self._index(player, data.get("index", -1))
        # The queue may have moved on since the page was drawn.
        if data.get("title") and player.queue[index].title != data["title"]:
            raise PanelError("queue_changed")
        player.queue.pop(index)
        await self._publish(player, "removed")

    async def _move(self, guild: discord.Guild, data: Dict[str, Any]) -> None:
        player = self._player(guild)
        source = self._index(player, data.get("from", -1))
        if data.get("title") and player.queue[source].title != data["title"]:
            raise PanelError("queue_changed")
        target = self._index(player, data.get("to", -1))
        player.queue.insert(target, player.queue.pop(source))
        await self._publish(player, "moved")

    async def _clear(self, guild: discord.Guild, _data: Dict[str, Any]) -> None:
        player = self._player(guild)
        player.queue.clear()
        await self._publish(player, "cleared")

    async def _playlist_load(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        tracks, _meta = await self.bot.playlist_service.load_playlist(guild.id, self._name(data))
        if not tracks:
            raise PanelError("playlist_empty", 404)
        player = await self._connect(guild, data.get("channelId"))
        return {"added": await self._add(guild, player, tracks, "playlist_loaded")}
