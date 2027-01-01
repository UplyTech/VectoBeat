"""Checks and the answer that all profile commands share."""

from __future__ import annotations

from typing import TYPE_CHECKING, Optional

import aiohttp
import discord

from src.commands.profile.common import ANNOUNCEMENT_LABELS, MSG_GUILD_ONLY, MSG_MEMBER_UNKNOWN
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part

if TYPE_CHECKING:
    from src.services.profile_service import GuildProfile


class ProfileChecks(Part):
    """Checks and the answer that all profile commands share."""

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _ensure_manage_guild(inter: discord.Interaction) -> Optional[str]:
        """Verify the invoker has manage_guild permissions."""
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if not member.guild_permissions.manage_guild:
            return t("You need the `Manage Server` permission for this.", lang)
        return None

    async def _push_bot_defaults(self, user_id: int, defaults: dict[str, int | bool | str]) -> None:
        """Synchronise bot defaults back to the control panel."""
        settings_service = getattr(self.bot, "server_settings", None)
        if not settings_service or not getattr(settings_service, "config", None):
            return
        base_url = getattr(settings_service.config, "base_url", None)
        api_key = getattr(settings_service.config, "api_key", None)
        if not base_url or not api_key:
            return
        url = f"{base_url.rstrip('/')}/api/account/bot-settings"
        headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
        payload = {"discordId": str(user_id), **defaults}
        try:
            async with aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=5)) as session:
                async with session.put(url, json=payload, headers=headers) as resp:
                    if resp.status >= 400:
                        bot_logger = getattr(self.bot, "logger", None)
                        if bot_logger:
                            body = (await resp.text())[:200]
                            bot_logger.warning("Bot defaults sync failed (%s): %s", resp.status, body)
        except Exception as exc:  # pragma: no cover - defensive best-effort
            bot_logger = getattr(self.bot, "logger", None)
            if bot_logger:
                bot_logger.debug("Bot defaults sync error: %s", exc)

    @staticmethod
    def _profile_embed(inter: discord.Interaction, profile: GuildProfile) -> discord.Embed:
        """Build a concise embed representing the guild profile."""
        lang = language_for(inter)

        def switch(enabled: bool) -> str:
            return t("✅ On", lang) if enabled else t("❌ Off", lang)

        style = t(ANNOUNCEMENT_LABELS[profile.announcement_style], lang)
        embed = EmbedFactory(inter.guild.id if inter.guild else None, lang).primary(t("Music on this server", lang))
        embed.add_field(name=t("Volume at the start", lang), value=f"`{profile.default_volume}%`", inline=True)
        embed.add_field(name=t("Autoplay", lang), value=switch(profile.autoplay), inline=True)
        embed.add_field(name=t("Song messages", lang), value=style, inline=True)
        embed.add_field(name=t("Clearer sound", lang), value=switch(profile.adaptive_mastering), inline=True)
        embed.add_field(name=t("Activity log", lang), value=switch(profile.compliance_mode), inline=True)
        embed.set_footer(text=t("You can change all of this with the /profile commands.", lang))
        return embed
