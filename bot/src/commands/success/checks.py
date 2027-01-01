"""Who may use the commands of the success team."""

from __future__ import annotations

import datetime as dt
from typing import TYPE_CHECKING, Any, Dict, Optional

import discord
from discord.ext import commands

from src.commands.success.common import STATUS_LABELS
from src.utils.cards import plain
from src.utils.i18n import language_for, t
from src.utils.part import Part
from src.utils.security import SensitiveScope, has_scope, log_sensitive_action

if TYPE_CHECKING:
    from src.services.scale_contact_service import ScaleContactService


def _contact_service(bot: commands.Bot) -> ScaleContactService:
    svc = getattr(bot, "scale_contacts", None)
    if not svc:
        raise RuntimeError("Account contact service not configured.")
    return svc


def _status_label(value: Optional[str], lang: str) -> str:
    return t(STATUS_LABELS.get((value or "").lower(), STATUS_LABELS["submitted"]), lang)


def _format_timestamp(value: Optional[str]) -> str:
    """Return a Discord timestamp, which every reader sees in their own language and time zone."""
    if not value:
        return "–"
    try:
        parsed = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return value
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=dt.timezone.utc)
    return discord.utils.format_dt(parsed, style="f")


class SuccessChecks(Part):
    """Who may use the commands of the success team."""

    async def _ensure_success_pod_plan(self, inter: discord.Interaction) -> bool:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t("This command only works on a server.", lang)), ephemeral=True)
            return False
        settings = getattr(self.bot, "server_settings", None)
        if not settings:
            return True
        try:
            tier = await settings.tier(inter.guild.id)
        except Exception:
            tier = "free"
        if tier.lower() != "enterprise":
            await inter.response.send_message(
                view=plain(t("Requests to the developer are part of the **Enterprise** plan.", lang)),
                ephemeral=True,
            )
            return False
        return True

    def _is_staff(self, inter: discord.Interaction) -> bool:
        return has_scope(inter.user, SensitiveScope.SUCCESS_POD)

    def _log_action(self, inter: discord.Interaction, action: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        log_sensitive_action(
            self.bot,
            scope=SensitiveScope.SUCCESS_POD,
            action=action,
            guild=inter.guild,
            user=inter.user,
            metadata=metadata,
        )
