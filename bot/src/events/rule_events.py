"""Tells the rules of a server when somebody starts a game.

Discord sends this only with the Presence Intent, which is off unless BOT_PRESENCES is set. Whoever has not
agreed with ``/privacy games on`` is dropped at once, and nobody's game is stored.
"""

from __future__ import annotations

from typing import Any

import discord
from discord.ext import commands


class RuleEvents(commands.Cog):
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    @commands.Cog.listener()
    async def on_raw_presence_update(self, payload: discord.RawPresenceUpdateEvent) -> None:
        if payload.guild is None:
            return
        games = [str(entry.name) for entry in payload.activities if entry.type is discord.ActivityType.playing and entry.name]
        await self.bot.panel.rules.game(payload.guild, payload.user_id, games)


async def setup(bot: Any) -> None:
    await bot.add_cog(RuleEvents(bot))
