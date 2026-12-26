"""Statistics of a server end when the bot leaves it."""

import discord
from discord.ext import commands


class StatisticsEvents(commands.Cog):
    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    @commands.Cog.listener()
    async def on_guild_remove(self, guild: discord.Guild) -> None:
        """Delete the statistics and the song history after 30 days."""
        await self.bot.panel.stats.server_left(guild.id)  # type: ignore[attr-defined]

    @commands.Cog.listener()
    async def on_guild_join(self, guild: discord.Guild) -> None:
        """Coming back within that time keeps them."""
        await self.bot.panel.stats.server_joined(guild.id)  # type: ignore[attr-defined]


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(StatisticsEvents(bot))
