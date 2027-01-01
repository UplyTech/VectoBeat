"""Messages and plans that are due at a certain time."""

from __future__ import annotations

import asyncio
from datetime import datetime, timezone
from typing import Any

import discord
from redis import RedisError

from src.services.panel_errors import PanelError as PanelError
from src.utils.part import Part


class PanelMessages(Part):
    """Messages and plans that are due at a certain time."""

    async def write(self, guild: discord.Guild, channel_id: Any, **message: Any) -> bool:
        """Post a message that nobody asked for in this moment. It pings nobody, and a failure is only logged."""
        try:
            channel = self.check_text_channel(guild, channel_id)
            await channel.send(allowed_mentions=discord.AllowedMentions.none(), **message)
            return True
        except (PanelError, discord.HTTPException) as exc:
            self.logger.warning("Message not posted in %s: %s", guild.id, exc)
            return False

    # ------------------------------------------------------------------ what happens by itself
    async def run_due(self, now: datetime) -> int:
        """Start what is planned for this minute, follow the rules and post recaps. Returns how many starts there were."""
        started = await self.schedule.run_all(now)
        if self._tidied != (now.date(), now.hour):
            for guild in list(self.bot.guilds):
                await self.stats.forget_requesters(guild.id, now)
            self._tidied = (now.date(), now.hour)
        for guild in list(self.bot.guilds):
            for name, part in (("Rules", self.rules), ("Recap", self.recap)):
                try:
                    await part.run(guild, now)
                except RedisError:
                    raise
                except Exception:
                    self.logger.exception("%s failed for %s", name, guild.id)
        return started

    async def _schedule_loop(self) -> None:
        while True:
            await asyncio.sleep(20)
            try:
                await self.run_due(datetime.now(timezone.utc))
            except RedisError as exc:
                self.logger.warning("Schedule check failed: %s", exc)
            except Exception:  # keep the loop alive for the next minute
                self.logger.exception("Schedule check failed")
