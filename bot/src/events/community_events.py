"""Threads of the forum channel on our own server. Messages of every other channel are dropped at once."""

from __future__ import annotations

import logging
from typing import Any

import discord
from discord.ext import commands

from src.views.community_view import ForumChoice, IdeaVote, NoMoreAchievements

logger = logging.getLogger("VectoBeat.CommunityEvents")
# On the message that has arrived in the forum, so that nobody is surprised to find it there.
ARRIVED = "🌐"


class CommunityEvents(commands.Cog):
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    async def cog_load(self) -> None:
        self.bot.add_dynamic_items(ForumChoice, IdeaVote, NoMoreAchievements)

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        if message.author.bot or message.webhook_id or message.is_system() or not self.bot.community.is_forum_thread(message.channel):
            return
        # Without the Message Content Intent the text is empty.
        if message.content and await self.bot.community.thread_message(message) == "taken":
            try:
                await message.add_reaction(ARRIVED)
            except discord.HTTPException as exc:
                logger.debug("Reaction not set: %s", exc)

    @commands.Cog.listener()
    async def on_raw_message_edit(self, payload: discord.RawMessageUpdateEvent) -> None:
        message = payload.message
        if not payload.data.get("edited_timestamp") or message.author.bot or not self.bot.community.is_forum_thread(message.channel):
            return
        if message.content:
            await self.bot.community.thread_message(message)

    @commands.Cog.listener()
    async def on_raw_message_delete(self, payload: discord.RawMessageDeleteEvent) -> None:
        guild = self.bot.community.home
        if guild and payload.guild_id == guild.id and self.bot.community.is_forum_thread(guild.get_thread(payload.channel_id)):
            self.bot.community.message_deleted(payload.message_id)


async def setup(bot: Any) -> None:
    await bot.add_cog(CommunityEvents(bot))
