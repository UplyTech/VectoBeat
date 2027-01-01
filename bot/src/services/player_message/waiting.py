"""What the channel shows while nothing plays."""

from __future__ import annotations

from typing import Any

import discord

from src.services import seats
from src.services.bot_options import option
from src.services.player_message.common import logger
from src.services.player_message.shown import Shown
from src.utils.i18n import guild_language
from src.utils.part import Part
from src.views.player_view import IdleView


class Waiting(Part):
    """What the channel shows while nothing plays."""

    async def idle(self, guild_id: int) -> None:
        """Nothing is playing any more."""
        guild = self.bot.get_guild(guild_id)
        if guild is None:
            return
        self._halt(guild.id)
        # One invitation in the music channel is enough, and it comes from VectoBeat itself.
        channel = self.music_channel(guild)
        if channel and seats.current() is None:
            await self.invite(guild, channel)
            return
        async with self._lock(guild.id):
            shown = await self._known(guild.id)
            if shown and shown.card and await option(self.bot, guild.id, "playerMessage") == "per_song":
                await self._edit(guild, shown, shown.card, over=True)
                await self._forget(guild.id)
            else:
                await self._remove(guild, shown)

    async def invite(self, guild: Any, channel: Any) -> bool:
        """Show in the music channel that it waits for the name of a song."""
        async with self._lock(guild.id):
            shown = await self._known(guild.id)
            if shown and shown.idle and shown.message_id == channel.last_message_id:
                return True
            await self._remove(guild, shown)
            view = IdleView(guild_language(self.bot, guild))
            try:
                message = await channel.send(view=view, silent=True)
            except discord.HTTPException as exc:
                logger.warning("Music channel of guild %s cannot be used: %s", guild.id, exc)
                return False
            await self._note(guild.id, Shown(channel.id, message.id, idle=True))
            return True

    async def leave_channel(self, guild: Any) -> None:
        """Remove the message, because the music channel was switched off."""
        self._halt(guild.id)
        async with self._lock(guild.id):
            await self._remove(guild, await self._known(guild.id))
