"""Checks the voice channel and the permissions in it."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

import discord
import lavalink

from src.commands.connection.common import REQUIRED_VOICE_PERMS
from src.services.profile_service import start_volume
from src.utils.i18n import t
from src.utils.part import Part
from src.utils.permissions import permission_lines

if TYPE_CHECKING:
    from src.main import VectoBeat


class Checking(Part):
    """Checks the voice channel and the permissions in it."""

    @staticmethod
    def _channel_info(channel: discord.VoiceChannel | discord.StageChannel, lang: str) -> str:
        """Return a human friendly description of a voice channel."""
        details = t(
            "Bitrate: {bitrate} kbps • Places: {limit}",
            lang,
            bitrate=channel.bitrate // 1000,
            limit=channel.user_limit or "∞",
        )
        return f"`{channel.name}` (`{channel.id}`)\n{details}"

    def _permissions_summary(
        self, member: discord.Member, channel: discord.VoiceChannel | discord.StageChannel, lang: str
    ) -> tuple[str, list[str]]:
        """List permission status for required voice capabilities."""
        perms = channel.permissions_for(member)
        missing = [name for name in REQUIRED_VOICE_PERMS if not getattr(perms, name, False)]
        return permission_lines(perms, REQUIRED_VOICE_PERMS, lang), missing

    @staticmethod
    def _find_player(bot: VectoBeat, guild_id: int) -> Optional[lavalink.DefaultPlayer]:
        """Return the Lavalink player associated with the guild."""
        return bot.lavalink.player_manager.get(guild_id)

    async def _ensure_ready(self):
        """Ensure Lavalink nodes are connected before attempting a join."""
        manager = getattr(self.bot, "lavalink_manager", None)
        if manager:
            try:
                await manager.ensure_ready()
            except Exception as exc:  # pragma: no cover - defensive
                logger = getattr(self.bot, "logger", None)
                if logger:
                    logger.debug("Failed to refresh Lavalink nodes: %s", exc)

    # ------------------------------------------------------------------ commands
    async def _configure_player(self, player: lavalink.DefaultPlayer, guild: discord.Guild, channel: discord.abc.GuildChannel) -> None:
        """Apply guild-specific settings to the player after connection."""
        player.store("text_channel_id", channel.id)
        player.text_channel_id = channel.id  # type: ignore[attr-defined]
        manager = getattr(self.bot, "profile_manager", None)

        if manager:
            profile = manager.get(guild.id)
            player.store("autoplay_enabled", profile.autoplay)
            player.store("announcement_style", profile.announcement_style)
            desired_volume = start_volume(self.bot, guild.id)

            if player.volume != desired_volume:
                await player.set_volume(desired_volume)
