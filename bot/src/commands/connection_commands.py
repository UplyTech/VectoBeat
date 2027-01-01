"""Voice connection command set."""

from __future__ import annotations

import asyncio
from typing import cast, Any
from typing import TYPE_CHECKING

import discord
from discord import app_commands
from discord.ext import commands

from src.commands.connection.checking import Checking
from src.commands.connection.common import MSG_GUILD_ONLY
from src.commands.connection.joining import Connecting
from src.services import seats
from src.utils.cards import card, plain
from src.utils.command_topics import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.replies import short_answer
from src.utils.tone import say

if TYPE_CHECKING:
    from src.main import VectoBeat

MSG_NOT_CONNECTED = mark("I'm not in a voice channel.")

class ConnectionCommands(Checking, Connecting, commands.Cog):
    """Voice connection controls."""

    help_area = mark("Voice channel")
    help_place = 60

    def __init__(self, bot: commands.Bot):
        self.bot: VectoBeat = cast(Any, bot) # type: ignore
        self._connect_lock = asyncio.Lock()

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
