"""Checks before a playlist from another service is linked."""

from __future__ import annotations

import math

import discord

from src.commands.queue.common import (
    MSG_GUILD_ONLY, MSG_PLAYLISTS_NEED_PLAN, MSG_PLAYLISTS_UNAVAILABLE, MSG_PLAYLIST_NAME,
)
from src.services.playlists.errors import PlaylistStorageError
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part


class PlaylistLinkChecks(Part):
    """Checks before a playlist from another service is linked."""

    async def _may_link(self, inter: discord.Interaction, factory: EmbedFactory, name: str, source_url: str) -> bool:
        """Return whether everything fits. Otherwise the person has got the reason already."""
        lang = language_for(inter)
        if inter.guild and not await self._throttle_command(inter, "playlist_sync"):
            return False
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return False
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return False

        cleaned = name.strip()
        if not cleaned or len(cleaned) > 64:
            await inter.response.send_message(
                view=card(factory.error(t(MSG_PLAYLIST_NAME, lang))), ephemeral=True
            )
            return False

        if not await self._playlist_sync_enabled(inter.guild.id):
            message = t(
                "Linked playlists are switched off here. "
                "With the Starter plan or higher you can switch them on in the Control Panel.",
                lang,
            )
            await inter.response.send_message(view=card(factory.error(message)), ephemeral=True)
            return False

        normalised_url = source_url.strip()
        if not self._looks_like_url(normalised_url):
            await inter.response.send_message(
                view=card(factory.error(t("Please enter a link that starts with https://.", lang))), ephemeral=True
            )
            return False

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return False

        try:
            existing_names = await self._playlist_service().list_playlists(inter.guild.id)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed to list playlists while syncing for guild %s: %s",
                    inter.guild.id,
                    exc,
                )
            await inter.response.send_message(
                view=card(factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))), ephemeral=True
            )
            return False

        normalised = cleaned.lower()
        existing_lookup = {entry.lower() for entry in existing_names}
        if (
            math.isfinite(playlist_cap)
            and playlist_cap > 0
            and len(existing_names) >= int(playlist_cap)
            and normalised not in existing_lookup
        ):
            warning = factory.error(self._playlist_limit_message(plan_tier, int(playlist_cap), lang))
            await inter.response.send_message(view=card(warning), ephemeral=True)
            return False
        return True
