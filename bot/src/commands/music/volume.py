"""The commands /volume and /volumeinfo."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.shared.common import MSG_GUILD_ONLY, MSG_NOT_CONNECTED
from src.utils.cards import card
from src.utils.command_topics import PLAYING, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class Volume(CommandPart):
    """The commands /volume and /volumeinfo."""

    @app_commands.command(name="volume", description="Set the volume from 0 to 200 percent.",
                          extras=about(topic=PLAYING, place=5, words="louder quieter loud quiet sound lauter leiser laut leise ton lautstärke", example="60"))
    @app_commands.describe(level="Volume in percent, 100 is normal")
    async def volume(self, inter: discord.Interaction, level: app_commands.Range[int, 0, 200]) -> None:
        """Adjust the playback volume."""
        factory, player = await self._prepare_dj_command(inter, check_playing=False)
        if not factory or not player:
            return
        await player.set_volume(level)
        embed = factory.primary(self._say(inter, "Volume set to {level}%", factory.lang, level=level))
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "volume", details=f"{level}%")

    @app_commands.command(name="volume-info", description="Show the current volume and the volume I start with.")
    async def volume_info(self, inter: discord.Interaction) -> None:
        """Display current volume plus the defaults that will be applied."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(
                view=card(factory.warning(t(MSG_GUILD_ONLY, lang))),
                ephemeral=True,
            )
            return

        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        current_volume = getattr(player, "volume", None)

        profile_manager = self._profile_manager()
        profile = profile_manager.get(inter.guild.id) if profile_manager else None

        settings_service = self._settings_service()
        global_default = settings_service.global_default_volume() if settings_service else None
        guild_default = getattr(profile, "default_volume", None)
        applied_default = global_default or guild_default

        embed = factory.primary(t("Volume", lang))
        embed.add_field(
            name=t("Now", lang),
            value=f"`{current_volume}%`" if current_volume is not None else t(MSG_NOT_CONNECTED, lang),
            inline=True,
        )
        embed.add_field(
            name=t("When I join", lang),
            value=f"`{applied_default}%`" if applied_default is not None else t("Not set", lang),
            inline=True,
        )
        embed.add_field(
            name=t("Set for this server", lang),
            value=f"`{guild_default}%`" if guild_default is not None else t("Not set", lang),
            inline=True,
        )
        embed.add_field(
            name=t("Set in the Control Panel", lang),
            value=f"`{global_default}%`" if global_default is not None else t("Not set", lang),
            inline=True,
        )
        embed.set_footer(text=t("I use this volume every time I join a voice channel.", lang))

        await inter.response.send_message(view=card(embed), ephemeral=True)
