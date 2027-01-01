"""The commands /playlist list and /playlist delete."""

from __future__ import annotations

import discord
from discord import app_commands

from src.commands.queue.common import MSG_GUILD_ONLY, MSG_PLAYLISTS_NEED_PLAN, MSG_PLAYLISTS_UNAVAILABLE
from src.commands.queue.group import playlist
from src.services.playlists.errors import PlaylistStorageError
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart


class PlaylistShort(CommandPart):
    """The commands /playlist list and /playlist delete."""

    @playlist.command(name="list", description="Show all saved playlists of this server.")
    async def playlist_list(self, inter: discord.Interaction):
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        _, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        service = self._playlist_service()
        try:
            names = await service.list_playlists(inter.guild.id)
            if self.bot.logger:
                self.bot.logger.info("Listed %s playlists for guild %s", len(names), inter.guild.id)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error("Failed to list playlists for guild %s: %s", inter.guild.id, exc)
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        if not names:
            warning_embed = factory.warning(t("There are no saved playlists yet.", lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        embed = factory.primary(t("Saved playlists", lang))
        embed.description = "\n".join(f"- `{name}`" for name in names)
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @playlist.command(name="delete", description="Delete a saved playlist.")
    @app_commands.describe(name="Name of the playlist")
    async def playlist_delete(self, inter: discord.Interaction, name: str):
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        factory = EmbedFactory(inter.guild.id, lang)
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        service = self._playlist_service()
        cleaned = name.strip()
        try:
            removed = await service.delete_playlist(inter.guild.id, cleaned)
            if removed and self.bot.logger:
                self.bot.logger.info(
                    "Deleted playlist '%s' for guild %s by user %s",
                    cleaned,
                    inter.guild.id,
                    inter.user.id,
                )
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist delete failed for '%s' (guild %s, user %s): %s",
                    cleaned,
                    inter.guild.id,
                    inter.user.id,
                    exc,
                )
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        if not removed:
            warning_embed = factory.warning(t("There is no playlist called {name}.", lang, name=cleaned))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        embed = factory.success(t("Playlist deleted", lang), f"`{cleaned}`")
        await inter.response.send_message(view=card(embed), ephemeral=True)
