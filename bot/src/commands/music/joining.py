"""Brings the bot into the voice channel."""

from __future__ import annotations

import asyncio
from typing import Optional, Tuple

import discord
import lavalink
from lavalink.errors import ClientError

from src.commands.music.common import MSG_NO_MUSIC_SERVER, VOICE_PERMISSIONS
from src.commands.shared.common import MSG_GUILD_ONLY
from src.services import seats
from src.services.lavalink.client import LavalinkVoiceClient
from src.services.profile_service import start_volume
from src.services.voting.rules import mode_of
from src.utils.cards import plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part
from src.utils.permissions import permission_lines
from src.utils.replies import send_private, send_short, short_answer


class Joining(Part):
    """Brings the bot into the voice channel."""

    async def _ensure_lavalink_available(
        self, inter: discord.Interaction, factory: EmbedFactory
    ) -> bool:
        """Make sure at least one Lavalink node is reachable before connecting."""
        manager = getattr(self.bot, "lavalink_manager", None)
        try:
            if manager:
                await manager.ensure_ready()
        except Exception as exc:  # pragma: no cover - defensive
            bot_logger = getattr(self.bot, "logger", None)
            if bot_logger:
                bot_logger.debug("Failed to ensure Lavalink readiness: %s", exc)

        client = getattr(self.bot, "lavalink", None)
        available_nodes = []
        if client and getattr(client, "node_manager", None):
            available_nodes = getattr(client.node_manager, "available_nodes", [])  # type: ignore[attr-defined]

        if available_nodes:
            return True

        await short_answer(inter, MSG_NO_MUSIC_SERVER)
        return False

    def _permissions_summary(self, me: discord.Member, channel: discord.VoiceChannel, lang: str) -> Tuple[bool, str]:
        """Summarise voice permissions and indicate if any critical ones are missing."""
        perms = channel.permissions_for(me)
        complete = all(getattr(perms, name, False) for name in VOICE_PERMISSIONS)
        return complete, permission_lines(perms, VOICE_PERMISSIONS, lang)

    async def _player(self, inter: discord.Interaction) -> Optional[lavalink.DefaultPlayer]:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)

        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return None

        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not member or not member.voice or not member.voice.channel:
            await short_answer(inter, "Join a voice channel first, then I'll come along.")
            return None

        seats.start_in(self.bot, inter.guild, member.voice.channel)
        player = self.bot.lavalink.player_manager.get(inter.guild.id)

        home = seats.here(inter.guild)
        me = home.me or inter.guild.get_member(self.bot.user.id)  # type: ignore[arg-type]
        if home.voice_client is None:
            channel: discord.VoiceChannel = seats.channel_here(member.voice.channel)
            if not me:
                await short_answer(inter, "I couldn't check my permissions on this server. Please try again.")
                return None
            ok, summary = self._permissions_summary(me, channel, lang)
            if not ok:
                await send_private(inter, factory.error(summary, t("I'm missing permissions in your voice channel", lang)))
                return None
            if not await self._ensure_lavalink_available(inter, factory):
                return None
            try:
                await channel.connect(cls=LavalinkVoiceClient)  # type: ignore[arg-type]
            except ClientError as exc:
                bot_logger = getattr(self.bot, "logger", None)
                if bot_logger:
                    bot_logger.warning("Lavalink not available for guild %s: %s", inter.guild.id, exc)
                await short_answer(inter, MSG_NO_MUSIC_SERVER)
                return None
            except Exception as exc:  # pragma: no cover - network/Discord behaviour
                bot_logger = getattr(self.bot, "logger", None)
                if bot_logger:
                    bot_logger.error("Voice connection failed for guild %s: %s", inter.guild.id, exc)
                await short_answer(inter, "I couldn't join your voice channel. Please try again in a moment.")
                return None
            player = self.bot.lavalink.player_manager.get(inter.guild.id)

        if not player:
            await short_answer(inter, MSG_NO_MUSIC_SERVER)
            return None

        if not player.is_connected:
            for _ in range(20):
                if player.is_connected:
                    break
                await asyncio.sleep(0.1)

        player.text_channel_id = getattr(inter.channel, "id", None)
        manager = getattr(self.bot, "profile_manager", None)
        if manager:
            profile = manager.get(inter.guild.id)
            player.store("autoplay_enabled", profile.autoplay)
            player.store("announcement_style", profile.announcement_style)
            desired_volume = start_volume(self.bot, inter.guild.id)
            if player.volume != desired_volume:
                await player.set_volume(desired_volume)
        await self._apply_player_region(inter.guild.id, player)
        return player

    async def come_along(self, inter: discord.Interaction) -> Optional[lavalink.DefaultPlayer]:
        """Check that this person may add songs and join the voice channel. Otherwise answer and return None."""
        assert inter.guild is not None
        mode = await mode_of(self.bot, inter.guild.id, "add")
        if (error := await self._collaboration_guard(inter, mode)) is not None:
            await send_short(inter, error)
            return None
        return await self._player(inter)
