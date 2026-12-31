"""The song as the status of the voice channel, if the server has switched that on (``channelStatus``)."""

from __future__ import annotations

import logging
from typing import Any

import discord

from src.services.bot_options import option
from src.utils.cards import plain
from src.utils.i18n import guild_language, t
from src.utils.permissions import permission_label

logger = logging.getLogger("VectoBeat.ChannelStatus")
RIGHT = "set_voice_channel_status"
MAX_LENGTH = 500


class ChannelStatus:
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    async def show(self, player: Any, title: str) -> None:
        guild = self.bot.get_guild(player.guild_id)
        channel = guild.get_channel(int(player.channel_id)) if guild and player.channel_id else None
        if channel is None or channel.type is not discord.ChannelType.voice:
            return
        if not await option(self.bot, guild.id, "channelStatus"):
            await self.clear(player)
            return
        if not getattr(channel.permissions_for(guild.me), RIGHT):
            await self._explain(guild, player)
            return
        if player.fetch("status_channel") not in (None, channel.id):
            await self.clear(player)
        await self._write(channel, title[:MAX_LENGTH])
        player.store("status_channel", channel.id)

    async def clear(self, player: Any) -> None:
        """Remove the status, but only one that comes from the bot. Call it while the bot is still in the channel."""
        channel_id = player.fetch("status_channel")
        if channel_id is None:
            return
        player.store("status_channel", None)
        guild = self.bot.get_guild(player.guild_id)
        channel = guild.get_channel(channel_id) if guild else None
        if channel:
            await self._write(channel, None)

    @staticmethod
    async def _write(channel: Any, status: str | None) -> None:
        try:
            await channel.edit(status=status)
        except discord.HTTPException as exc:
            logger.warning("Status of voice channel %s not changed: %s", channel.id, exc)

    async def _explain(self, guild: Any, player: Any) -> None:
        """Say once per session which right is missing."""
        if player.fetch("status_explained"):
            return
        player.store("status_explained", True)
        lang = guild_language(self.bot, guild)
        text = t("I can't show the song at the voice channel. For that I need the permission `{permission}`.", lang,
                 permission=permission_label(RIGHT, lang))
        channel = self.bot.session.messages.channel_for(player)
        if channel:
            try:
                await channel.send(view=plain(text), silent=True)
            except discord.HTTPException as exc:
                logger.debug("Hint about the status not sent: %s", exc)
