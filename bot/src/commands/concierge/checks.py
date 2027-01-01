"""Who may use the concierge commands."""

from __future__ import annotations

from typing import Any, Dict, Optional

import discord

from src.commands.concierge.common import CONCIERGE_TIERS
from src.utils.cards import plain
from src.utils.i18n import language_for, t
from src.utils.part import Part
from src.utils.security import SensitiveScope, has_scope, log_sensitive_action


class ConciergeChecks(Part):
    """Who may use the concierge commands."""

    async def _ensure_concierge_plan(self, inter: discord.Interaction) -> bool:
        settings = getattr(self.bot, "server_settings", None)
        if not settings or not inter.guild:
            return True
        try:
            tier = await settings.tier(inter.guild.id)
        except Exception:
            tier = "free"
        if tier.lower() not in CONCIERGE_TIERS:
            await inter.response.send_message(
                view=plain(t("The Concierge is part of the **Enterprise** plan.", language_for(inter))),
                ephemeral=True,
            )
            return False
        return True

    def _is_staff(self, inter: discord.Interaction) -> bool:
        user = inter.user if isinstance(inter.user, discord.abc.User) else None
        if has_scope(user, SensitiveScope.CONCIERGE):
            return True
        # The bot keeps no members in memory, but Discord sends the one who asks along.
        return isinstance(user, discord.Member) and user.guild_permissions.manage_guild

    def _log(self, inter: discord.Interaction, action: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        log_sensitive_action(
            self.bot,
            scope=SensitiveScope.CONCIERGE,
            action=action,
            guild=inter.guild,
            user=inter.user if isinstance(inter.user, discord.abc.User) else None,
            metadata=metadata,
        )
