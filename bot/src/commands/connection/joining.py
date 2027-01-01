"""The command /connect."""

from __future__ import annotations

import discord
from discord import app_commands
from lavalink.errors import ClientError

from src.commands.connection.common import MSG_GUILD_ONLY, MSG_NO_MUSIC_SERVER
from src.services import seats
from src.services.lavalink.client import LavalinkVoiceClient
from src.utils.cards import card, plain
from src.utils.command_topics import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart
from src.utils.permissions import permission_label
from src.utils.replies import short_answer
from src.utils.tone import say


class Connecting(CommandPart):
    """The command /connect."""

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
