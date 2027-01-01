"""Words and checks of the commands for DJ roles."""

from __future__ import annotations

from typing import Optional

import discord

from src.commands.dj.common import ACTION_LABELS
from src.utils.i18n import language_for, t
from src.utils.tracks import LOOP_NAMES


class DJRoles:
    """Words and checks of the commands for DJ roles."""

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _ensure_manage_guild(inter: discord.Interaction) -> Optional[str]:
        lang = language_for(inter)
        if not inter.guild:
            return t("This command only works on a server.", lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t("I couldn't find you on this server. Please try again.", lang)
        if not member.guild_permissions.manage_guild:
            return t("You need the `Manage Server` permission for this.", lang)
        return None

    @staticmethod
    def _role_mentions(guild: discord.Guild, role_ids: list[int], lang: str) -> str:
        mentions = []
        for role_id in role_ids:
            role = guild.get_role(role_id)
            if role:
                mentions.append(role.mention)
        return ", ".join(mentions) if mentions else t("These roles no longer exist.", lang)

    @staticmethod
    def _action_text(action: str, details: str, lang: str) -> str:
        """Describe one entry of the log. Actions are stored as ``skip``, ``queue:clear`` or ``config:add-role``."""
        name = action.removeprefix("queue:").replace(":", "-")
        if name == "loop" and details in LOOP_NAMES.values():
            details = t(details, lang)
        elif details == "Control Panel":
            details = t("in the Control Panel", lang)
        label = t(ACTION_LABELS[name], lang) if name in ACTION_LABELS else f"`{action}`"
        return f"{label} — {details}" if details else label
