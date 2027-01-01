"""Checks before a setting of the server is changed."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

import discord

from src.commands.settings.common import MSG_GUILD_ONLY, MSG_MEMBER_UNKNOWN
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part

if TYPE_CHECKING:
    from src.services.server_settings_service import ServerSettingsService


class SettingsChecks(Part):
    """Checks before a setting of the server is changed."""

    def _settings_service(self) -> Optional[ServerSettingsService]:
        return getattr(self.bot, "server_settings", None)

    def _ensure_manage_guild(self, inter: discord.Interaction) -> Optional[str]:
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if member.guild_permissions.manage_guild or member.guild_permissions.administrator:
            return None
        return t("You need the `Manage Server` permission for this.", lang)

    async def _prepare_settings_update(self, inter: discord.Interaction) -> Optional[tuple[EmbedFactory, ServerSettingsService]]:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return None

        factory = EmbedFactory(inter.guild.id, lang)
        error = self._ensure_manage_guild(inter)
        if error:
            await inter.response.send_message(view=card(factory.error(error)), ephemeral=True)
            return None

        service = self._settings_service()
        if not service:
            await inter.response.send_message(
                view=card(factory.error(t("I can't reach the settings right now. Please try again later.", lang))), ephemeral=True
            )
            return None

        await inter.response.defer(ephemeral=True)
        return factory, service
