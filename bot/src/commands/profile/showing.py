"""What the bot shows and keeps."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.profile.common import MSG_GUILD_ONLY, _manager
from src.commands.profile.group import profile
from src.utils.cards import card, plain
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class ProfileShowing(CommandPart):
    """What the bot shows and keeps."""

    # ------------------------------------------------------------------ slash commands
    @profile.command(name="show", description="Show how music plays on this server.")
    async def show(self, inter: discord.Interaction) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        profile = _manager(self.bot).get(inter.guild.id)  # type: ignore[union-attr]
        await inter.response.send_message(view=card(self._profile_embed(inter, profile)), ephemeral=True)

    @profile.command(name="set-announcement", description="Choose what the message for a new song looks like.")
    @app_commands.describe(style="A card with the cover or one line of text")
    @app_commands.choices(
        style=[
            app_commands.Choice(name="Card with cover", value="rich"),
            app_commands.Choice(name="One line of text", value="minimal"),
        ]
    )
    async def set_announcement(self, inter: discord.Interaction, style: app_commands.Choice[str]) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, announcement_style=style.value)  # type: ignore[union-attr]

        player = self.bot.lavalink.player_manager.get(inter.guild.id)  # type: ignore[union-attr]
        if player:
            player.store("announcement_style", profile.announcement_style)

        await inter.response.send_message(
            view=card(self._profile_embed(inter, profile)),
            ephemeral=True,
        )

    @profile.command(name="set-compliance", description="Keep an activity log that you can export.")
    @app_commands.describe(enabled="Switch it on or off")
    async def set_compliance(self, inter: discord.Interaction, enabled: bool) -> None:
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        manager = _manager(self.bot)
        profile = await manager.update(inter.guild.id, compliance_mode=enabled)
        await inter.response.send_message(view=card(self._profile_embed(inter, profile)), ephemeral=True)
