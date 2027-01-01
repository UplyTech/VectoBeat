"""Takes wishes of the website, one after the other per server."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any, Dict

import discord
from redis import RedisError

from src.licensing.local_mode import may_serve
from src.services import seats
from src.services.panel_errors import PanelError as PanelError
from src.services.playlists.errors import PlaylistStorageError
from src.utils.logger import one_line
from src.utils.part import Part

# Shown in the DJ log, next to the same actions from Discord.
LOGGED_ACTIONS = {"skip", "stop", "clear", "remove", "move", "shuffle", "playlist-load"}
# These actions change the queue and can be taken back. The page offers it for 8 seconds.
UNDOABLE = {"clear", "stop", "remove", "move", "shuffle", "play", "mood", "playlist-load"}


class Dispatching(Part):
    """Takes wishes of the website, one after the other per server."""

    async def handle(self, guild_id: int, action: str, data: Dict[str, Any]) -> Any:
        """Run one action for one guild."""
        if action in self.stats.personal:
            try:
                return await self.stats.personal[action](data)
            except RedisError as exc:
                self.logger.error("Personal action %s failed: %s", one_line(action), exc)
                raise PanelError("storage_unavailable", 503) from exc
        handler = self._actions.get(action)
        if handler is None:
            raise PanelError("unknown_action", 404)
        guild = self.bot.get_guild(guild_id)
        if guild is None:
            raise PanelError("bot_not_on_server", 404)
        if not may_serve(self.bot, guild_id):
            raise PanelError("local_mode", 403)
        with seats.acting(self._seat(guild, data)):
            return await self._handle(handler, guild, action, data)

    def _seat(self, guild: discord.Guild, data: Dict[str, Any]) -> Any:
        """Return the bot the page has chosen, None for VectoBeat itself."""
        number = data.pop("player", None)
        if not number or str(number) == "1":
            return None
        chosen = self.bot.extras.by_number(number) if seats.extras(self.bot) else None
        if chosen is None or chosen.get_guild(guild.id) is None:
            raise PanelError("extra_bot_gone")
        return chosen

    async def _handle(self, handler: Any, guild: discord.Guild, action: str, data: Dict[str, Any]) -> Any:
        guild_id = guild.id
        player = self._find(guild) if action in UNDOABLE else None
        before = self._moment(player) if player is not None else None
        try:
            result = await handler(guild, data)
        except (RedisError, PlaylistStorageError) as exc:
            self.logger.error("Panel action %s failed for %s: %s", one_line(action), guild_id, exc)
            raise PanelError("storage_unavailable", 503) from exc
        if action in LOGGED_ACTIONS and str(data.get("actorId") or "").isdigit():
            await self.bot.dj_permissions.record_action(
                guild_id, SimpleNamespace(id=int(data["actorId"])), action, details="Control Panel"
            )
        token = self._remember(guild_id, action, player, before) if before else None
        return {**(result or {}), "undo": token} if token else result
