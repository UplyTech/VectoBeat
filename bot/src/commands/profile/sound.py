"""How the music sounds and goes on."""

from __future__ import annotations

from typing import Any, cast

import discord
from discord import app_commands

from src.commands.profile.common import MSG_GUILD_ONLY, _manager
from src.commands.profile.group import profile
from src.utils.cards import card, plain
from src.utils.command_topics import SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class ProfileSound(CommandPart):
    """How the music sounds and goes on."""

    @profile.command(name="set-volume", description="Set the volume I start with on this server.",
                     extras=about(topic=SET_UP, place=4, example="60"))
    @app_commands.describe(level="Volume in percent, 100 is normal")
    async def set_volume(self, inter: discord.Interaction, level: app_commands.Range[int, 0, 200]) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, volume=level)  # type: ignore[union-attr]

        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if player:
            await player.set_volume(profile.default_volume)

        await inter.response.send_message(
            view=card(self._profile_embed(inter, profile)),
            ephemeral=True,
        )
        # Push the new default back to the control panel so UI stays in sync. This can take longer
        # than Discord waits for an answer.
        await self._push_bot_defaults(inter.user.id, {"defaultVolume": profile.default_volume})

    @profile.command(name="set-autoplay", description="Let me add matching songs when the queue is empty.")
    @app_commands.describe(enabled="Switch it on or off")
    async def set_autoplay(self, inter: discord.Interaction, enabled: bool) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        if enabled:
            service = getattr(self.bot, "server_settings", None)
            if service and not await service.allows_ai_recommendations(inter.guild.id):
                lang = language_for(inter)
                warning = EmbedFactory(inter.guild.id, lang).warning(
                    t("Autoplay is part of the Pro plan", lang),
                    t("You can change the plan of this server in the Control Panel.", lang),
                )
                await inter.response.send_message(view=card(warning), ephemeral=True)
                return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, autoplay=enabled)  # type: ignore[union-attr]

        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if player:
            player.store("autoplay_enabled", profile.autoplay)

        await inter.response.send_message(
            view=card(self._profile_embed(inter, profile)),
            ephemeral=True,
        )

    @profile.command(name="set-mastering", description="A little more bass and treble for every song.")
    @app_commands.describe(enabled="Switch it on or off")
    async def set_mastering(self, inter: discord.Interaction, enabled: bool) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, adaptive_mastering=enabled)

        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if player:
            cog = self.bot.get_cog("MusicEvents")
            if cog and hasattr(cog, "_apply_adaptive_mastering"):
                await cast(Any, cog)._apply_adaptive_mastering(player)

        await inter.response.send_message(view=card(self._profile_embed(inter, profile)), ephemeral=True)
