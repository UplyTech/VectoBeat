"""Finds the channel for the player message."""

from __future__ import annotations

from typing import Any

import discord

from src.services.player_message.shown import Shown
from src.utils.part import Part


class MusicChannel(Part):
    """Finds the channel for the player message."""

    # ------------------------------------------------------------------ where
    def music_channel(self, guild: Any) -> Any:
        """Return the music channel of the server if there is one and the bot may write in it."""
        channel_id = str(self.bot.profile_manager.get(guild.id).music_channel_id or "")
        channel = guild.get_channel(int(channel_id)) if channel_id.isdigit() else None
        return channel if channel and self._may_write(guild, channel) else None

    def is_music_channel(self, guild: Any, channel: Any) -> bool:
        return str(channel.id) == str(self.bot.profile_manager.get(guild.id).music_channel_id or "")

    @staticmethod
    def _may_write(guild: Any, channel: Any) -> bool:
        try:
            rights = channel.permissions_for(guild.me)
        except (AttributeError, discord.ClientException):  # the channel of a thread may be unknown
            return True
        writes = rights.send_messages_in_threads if isinstance(channel, discord.Thread) else rights.send_messages
        return bool(rights.view_channel and writes and rights.embed_links)

    def channel_for(self, player: Any) -> Any:
        """Return the music channel, or the channel of the last command."""
        guild = self.bot.get_guild(player.guild_id)
        if guild is None:
            return None
        if channel := self.music_channel(guild):
            return channel
        channel_id = getattr(player, "text_channel_id", None)
        find = getattr(guild, "get_channel_or_thread", guild.get_channel)
        channel = find(int(channel_id)) if channel_id else None
        return channel if channel and self._may_write(guild, channel) else None

    def _message(self, guild: Any, shown: Shown) -> Any:
        find = getattr(guild, "get_channel_or_thread", guild.get_channel)
        channel = find(shown.channel_id)
        return channel.get_partial_message(shown.message_id) if channel else None
