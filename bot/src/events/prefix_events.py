"""Commands as a chat message (``!play``, ``@VectoBeat play``). The slash commands do the work.

What people write is never logged or stored. Everything that is not a command is dropped at once.
"""

from __future__ import annotations

import logging
from typing import Any, Dict, cast

import discord
from discord.ext import commands

from src.events.prefix.running import PrefixRunning
from src.events.prefix.searching import PrefixSearch
from src.licensing.local_mode import served
from src.services import seats
from src.utils.cards import plain
from src.utils.i18n import language_for, t
from src.utils.message_interaction import MessageInteraction, TidyInteraction
from src.utils.prefix_names import DEFAULT_PREFIX
from src.utils.prefix import after_prefix, find_command, might_be_command, similar_command

logger = logging.getLogger("VectoBeat.Prefix")

class PrefixEvents(PrefixRunning, PrefixSearch, commands.Cog):
    """Read chat messages and run the command in them."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot: Any = bot
        # Last known prefix per server. It only sorts out messages, the settings decide.
        self._prefixes: Dict[int, str] = {}

    @commands.Cog.listener()
    async def on_message(self, message: discord.Message) -> None:
        guild = message.guild
        if message.author.bot or message.webhook_id or not guild or not self.bot.intents.message_content:
            return
        bot_id = self.bot.user.id
        known = self._prefixes.get(guild.id, DEFAULT_PREFIX)
        if message.is_system() or not might_be_command(message.content, known, bot_id):
            return
        try:
            prefix = await self.bot.server_settings.command_prefix(guild.id)
        except Exception as exc:
            logger.warning("Could not read the prefix of guild %s: %r", guild.id, exc)
            prefix = known
        if prefix is None:
            return
        self._prefixes[guild.id] = prefix
        text = after_prefix(message.content, prefix, bot_id)
        if text:
            await self._handle(cast(Any, self._interaction(message)), text, prefix)

    def _interaction(self, message: discord.Message) -> MessageInteraction:
        """In the music channel all answers go away again."""
        assert message.guild is not None
        in_music_channel = str(message.channel.id) == self.bot.profile_manager.get(message.guild.id).music_channel_id
        return (TidyInteraction if in_music_channel else MessageInteraction)(self.bot, message)

    async def _handle(self, inter: discord.Interaction, text: str, prefix: str) -> None:
        lang = language_for(inter)
        name, rest = find_command(text, lang)
        seats.choose(self.bot, inter)
        # Other bots listen to "!" too, so an unknown word is most likely for them.
        meant = None if name or not self._has_session(inter) else similar_command(text.split()[0], lang)
        if not (name or meant):
            return
        try:
            if not await self._can_answer(inter) or not await served(inter):
                return
            if name:
                await self._run(inter, name, rest, prefix)
                return
            hint = t("Did you mean `{command}`?", lang, command=f"{prefix}{meant}")
            await inter.response.send_message(view=plain(hint), ephemeral=True)
        except Exception as exc:
            await self.bot.tree.on_error(inter, exc)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(PrefixEvents(bot))
