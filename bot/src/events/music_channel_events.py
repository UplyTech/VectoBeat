"""Reads the music channel: a message there is the name of a song, a link or a sound file.

Messages of every other channel are dropped before their text is looked at. Nothing is logged or stored.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict

import discord
from discord.ext import commands

from src.licensing.local_mode import may_serve
from src.services import seats
from src.services.own_files import is_sound
from src.utils.cards import plain
from src.utils.i18n import guild_language, mark, t
from src.utils.message_interaction import TidyInteraction
from src.utils.permissions import permission_label
from src.utils.prefix_names import DEFAULT_PREFIX
from src.utils.prefix import after_prefix
from src.utils.replies import short_answer

MAX_LENGTH = 300
MSG_ONLY_SONGS = mark("Write just the name of a song here, or paste a link.")

logger = logging.getLogger("VectoBeat.MusicChannel")


class MusicChannelEvents(commands.Cog):
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        # One after another, or two quick messages would both try to join the voice channel.
        self._locks: Dict[int, asyncio.Lock] = {}

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        guild = message.guild
        if guild is None or message.author.bot or message.webhook_id or not self.bot.intents.message_content:
            return
        if str(message.channel.id) != self.bot.profile_manager.get(guild.id).music_channel_id or message.is_system():
            return
        if not may_serve(self.bot, guild.id) or self.bot.session.messages.music_channel(guild) is None:  # may no longer write there
            return
        async with self._locks.setdefault(guild.id, asyncio.Lock()):
            inter: Any = TidyInteraction(self.bot, message)
            try:
                if not await self._is_command(message):
                    await self._play(inter, message)
            except Exception as exc:
                await self.bot.tree.on_error(inter, exc)
            await self._tidy(message)
            seats.take(None)
            await self.bot.session.messages.to_bottom(guild.id)

    async def _is_command(self, message: Any) -> bool:
        """Commands are the work of prefix_events.py."""
        try:
            prefix = await self.bot.server_settings.command_prefix(message.guild.id)
        except Exception:
            prefix = DEFAULT_PREFIX
        return prefix is not None and after_prefix(message.content, prefix, self.bot.user.id) is not None

    async def _play(self, inter: Any, message: Any) -> None:
        controls = self.bot.get_cog("MusicControls")
        files = [entry for entry in message.attachments if is_sound(entry)]
        text = message.content.strip()
        if files:
            await self.bot.get_cog("DiscoverCommands").play_files(inter, files)
        elif text and "\n" not in text and len(text) <= MAX_LENGTH:
            await controls.play.callback(controls, inter, text)
        else:
            await short_answer(inter, MSG_ONLY_SONGS)

    async def _tidy(self, message: Any) -> None:
        """Remove the message if the bot may. Otherwise say once that it cannot."""
        guild = message.guild
        if message.channel.permissions_for(guild.me).manage_messages:
            try:
                await message.delete()
            except discord.HTTPException as exc:
                logger.debug("Message in the music channel not deleted: %s", exc)
            return
        if self.bot.profile_manager.get(guild.id).music_channel_told:
            return
        await self.bot.profile_manager.update(guild.id, music_channel_told=True)
        lang = guild_language(self.bot, guild)
        text = t("I can't delete messages there. If the channel should stay tidy, I need the permission `{permission}`.", lang,
                 permission=permission_label("manage_messages", lang))
        try:
            await message.channel.send(view=plain(text), silent=True)
        except discord.HTTPException as exc:
            logger.debug("Hint in the music channel not sent: %s", exc)


async def setup(bot: Any) -> None:
    await bot.add_cog(MusicChannelEvents(bot))
