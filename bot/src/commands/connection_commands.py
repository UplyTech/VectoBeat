"""Voice connection command set."""

from __future__ import annotations

import asyncio
from typing import Optional

import discord
import lavalink
from discord import app_commands
from discord.ext import commands
from typing import TYPE_CHECKING, cast, Any

if TYPE_CHECKING:
    from src.main import VectoBeat
from lavalink.errors import ClientError

from src.services import seats
from src.services.lavalink_service import LavalinkVoiceClient
from src.services.profile_service import start_volume
from src.utils.cards import card, plain
from src.utils.command_info import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.permissions import permission_label, permission_lines
from src.utils.replies import short_answer
from src.utils.tone import say

REQUIRED_VOICE_PERMS = ("connect", "speak", "view_channel", "use_voice_activation")
MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_NOT_CONNECTED = mark("I'm not in a voice channel.")
MSG_NO_MUSIC_SERVER = mark("I can't reach the music server right now. Please try again in a few minutes.")


class ConnectionCommands(commands.Cog):
    """Voice connection controls."""

    help_area = mark("Voice channel")
    help_place = 60

    def __init__(self, bot: commands.Bot):
        self.bot: VectoBeat = cast(Any, bot) # type: ignore
        self._connect_lock = asyncio.Lock()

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

    @app_commands.command(name="connect", description="Bring me into your voice channel.",
                          extras=about(place=1, words="join come beitreten holen"))
    async def connect(self, inter: discord.Interaction) -> None:
        """Connect the bot to the caller's voice channel with diagnostics."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)

        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        assert inter.guild is not None

        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        voice = getattr(member, "voice", None)
        if not member or not voice or not voice.channel:
            await short_answer(inter, "Join a voice channel first, then I'll come along.")
            return

        async with self._connect_lock:
            await self._ensure_ready()
            
            if not getattr(self, "bot", None):
                return

            seats.start_in(self.bot, inter.guild, voice.channel)
            player = self._find_player(self.bot, inter.guild.id)
            if player and player.is_connected:
                embed = factory.warning(t("I'm already in a voice channel.", lang))
                if player.channel_id:
                    vc = inter.client.get_channel(int(player.channel_id))
                    if isinstance(vc, (discord.VoiceChannel, discord.StageChannel)):
                        embed.add_field(name=t("Channel", lang), value=self._channel_info(vc, lang), inline=False)
                await inter.response.send_message(view=card(embed), ephemeral=True)
                return

            if getattr(self.bot, "lavalink", None) and not self.bot.lavalink.node_manager.available_nodes:
                await inter.response.send_message(
                    view=card(factory.error(t(MSG_NO_MUSIC_SERVER, lang))), ephemeral=True
                )
                return

            me = seats.here(inter.guild).me or inter.guild.get_member(getattr(self.bot.user, "id", 0))
            channel = seats.channel_here(voice.channel)
            if not isinstance(channel, (discord.VoiceChannel, discord.StageChannel)):
                await inter.response.send_message(
                    view=plain(t("I can only join voice and stage channels.", lang)), ephemeral=True
                )
                return

            if not me:
                await inter.response.send_message(
                    view=plain(t("I couldn't check my permissions on this server. Please try again.", lang)), ephemeral=True
                )
                return

            summary, missing = self._permissions_summary(me, channel, language_for(inter, public=True))
            if missing:
                missing_lines = "\n".join(f"- {permission_label(name, lang)}" for name in missing)
                embed = factory.error(missing_lines, t("I'm missing permissions in your voice channel", lang))
                await inter.response.send_message(view=card(embed), ephemeral=True)
                return

            try:
                await channel.connect(cls=LavalinkVoiceClient)  # type: ignore[arg-type]
            except ClientError as exc:
                logger = getattr(self.bot, "logger", None)
                if logger:
                    logger.warning("Lavalink not available for guild %s: %s", inter.guild.id, exc)
                await inter.response.send_message(
                    view=card(factory.error(t(MSG_NO_MUSIC_SERVER, lang))),
                    ephemeral=True,
                )
                return
            except Exception as exc:  # pragma: no cover - defensive
                logger = getattr(self.bot, "logger", None)
                if logger:
                    logger.error("Voice connection failed for guild %s: %s", inter.guild.id, exc)
                await inter.response.send_message(
                    view=card(factory.error(
                        t("I couldn't join your voice channel. Please try again in a moment.", lang)
                    )),
                    ephemeral=True,
                )
                return
            
            player = self._find_player(self.bot, inter.guild.id)
            if player and isinstance(inter.channel, (discord.TextChannel, discord.VoiceChannel, discord.StageChannel, discord.Thread)):
                await self._configure_player(player, inter.guild, inter.channel)  # type: ignore

            lang = language_for(inter, public=True)
            embed = EmbedFactory(inter.guild.id, lang).success(say(self.bot, inter.guild.id, "I'm here", lang), self._channel_info(channel, lang))
            embed.add_field(name=t("Permissions", lang), value=summary, inline=False)
            await inter.response.send_message(view=card(embed))

    @app_commands.command(name="disconnect", description="Send me out of the voice channel.",
                          extras=about(place=2, words="leave verlassen rauswerfen gehen"))
    async def disconnect(self, inter: discord.Interaction) -> None:
        """Disconnect from voice and destroy the Lavalink player."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        voice_client = seats.here(inter.guild).voice_client
        player = self._find_player(self.bot, inter.guild.id)

        if not voice_client and not player:
            await short_answer(inter, MSG_NOT_CONNECTED)
            return

        session = getattr(self.bot, "session", None)
        if session and player:
            await session.over(player, leaving=True)
        details = []
        if voice_client:
            if getattr(voice_client, "channel", None):
                details.append(f"`{getattr(voice_client.channel, 'name', '–')}`")
            await voice_client.disconnect(force=False)

        if player:
            await player.stop()
            await self.bot.lavalink.player_manager.destroy(inter.guild.id)
            details.append(t("The queue is empty now.", lang))

        embed = factory.success(say(self.bot, inter.guild.id, "I left the voice channel", lang), "\n".join(details) or None)
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @app_commands.command(name="voiceinfo", description="Show how well I'm connected to the voice channel.")
    async def voiceinfo(self, inter: discord.Interaction) -> None:
        """Display diagnostics for the current voice session."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        player = self._find_player(self.bot, inter.guild.id)
        voice_client = seats.here(inter.guild).voice_client

        if not player or not player.is_connected or not voice_client:
            warning_embed = factory.warning(t(MSG_NOT_CONNECTED, lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return
            
        channel = getattr(voice_client, "channel", None)
        if not channel:
            warning_embed = factory.warning(t(MSG_NOT_CONNECTED, lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        embed = factory.primary(t("Voice connection", lang))
        embed.add_field(name=t("Channel", lang), value=f"`{channel.name}` (`{channel.id}`)", inline=False)

        latencies = getattr(self.bot, "latencies", [])
        shard_latency = next((lat for sid, lat in latencies if sid == inter.guild.shard_id), getattr(self.bot, "latency", 0))
        embed.add_field(name=t("Delay to Discord", lang), value=f"`{shard_latency*1000:.2f} ms`", inline=True)
        playing = t("Yes", lang) if player.is_playing else t("No", lang)
        embed.add_field(name=t("Playing music", lang), value=playing, inline=True)
        embed.add_field(name=t("Songs in the queue", lang), value=f"`{len(getattr(player, 'queue', []))}`", inline=True)

        me = inter.guild.me or inter.guild.get_member(getattr(self.bot.user, "id", 0))
        if me and isinstance(channel, (discord.VoiceChannel, discord.StageChannel)):
            summary, _ = self._permissions_summary(me, channel, lang)
            embed.add_field(name=t("Permissions", lang), value=summary, inline=False)

        await inter.response.send_message(view=card(embed), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ConnectionCommands(bot))
