"""Listening parties."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any, Dict

import discord

from src.services.community.common import CONNECT_AHEAD, PARTIES_AT_ONCE, logger
from src.services.panel_errors import PanelError
from src.utils.part import Part


class Parties(Part):
    """Listening parties."""

    # ------------------------------------------------------------------ listening party
    async def _party(self, party: Dict[str, Any]) -> None:
        """Start the same playlist at the same second on every server that takes part and has listeners."""
        start = datetime.fromisoformat(party["startsAt"])
        limit = asyncio.Semaphore(PARTIES_AT_ONCE)

        async def wait(ahead: float) -> None:
            await asyncio.sleep(max(0.0, (start - datetime.now(timezone.utc)).total_seconds() - ahead))

        async def play(guild_id: int) -> None:
            guild = self.bot.get_guild(guild_id)
            if guild is None:
                return
            try:
                async with limit:
                    player = await self.bot.panel._connect(guild, None)
                await wait(0)
                busy = bool(player.current)
                if busy:
                    await self.bot.panel.handle(guild_id, "clear", {})
                await self.bot.panel.handle(guild_id, "play", {"query": party["url"]})
                if busy:
                    await self.bot.panel.handle(guild_id, "skip", {})
            except (PanelError, discord.DiscordException) as exc:
                logger.info("Listening party not started in guild %s: %r", guild_id, exc)
                return
            await self.ask("party-played", eventId=party["id"], guildId=str(guild_id))

        await wait(CONNECT_AHEAD)
        await asyncio.gather(*(play(int(guild_id)) for guild_id in party["guilds"]), return_exceptions=True)

    def forget_music(self, user_id: int) -> None:
        self._later(self.ask("forget-music", userId=str(user_id)))
