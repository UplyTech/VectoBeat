"\"\"\"Concierge desk slash commands with scoped permissions.\"\"\""

from __future__ import annotations

from typing import Any, Dict, Optional

import discord
from discord import app_commands
from discord.ext import commands

from src.services.concierge_service import ConciergeService
from src.utils.cards import card, plain
from src.utils.command_info import about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.security import SensitiveScope, has_scope, log_sensitive_action

CONCIERGE_TIERS = {"enterprise"}
MSG_UNAVAILABLE = mark("The Concierge is not available right now. Please try again later.")


def _service(bot: commands.Bot) -> ConciergeService:
    svc = getattr(bot, "concierge", None)
    if not svc:
        raise RuntimeError("Concierge service not configured.")
    return svc


class ConciergeCommands(commands.Cog):
    """Expose concierge request + staff tooling."""

    help_area = mark("Personal help")
    help_place = 160

    def __init__(self, bot: commands.Bot):
        self.bot = bot

    concierge = app_commands.Group(name="concierge", description="Personal help with your server, part of the Enterprise plan.", guild_only=True)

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
        if not inter.guild or not user:
            return False
        member = inter.guild.get_member(user.id)
        return bool(member and member.guild_permissions.manage_guild)

    def _log(self, inter: discord.Interaction, action: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        log_sensitive_action(
            self.bot,
            scope=SensitiveScope.CONCIERGE,
            action=action,
            guild=inter.guild,
            user=inter.user if isinstance(inter.user, discord.abc.User) else None,
            metadata=metadata,
        )

    @concierge.command(name="request", description="Ask us for help, for example with a move or an outage.")
    @app_commands.describe(
        contact="Email address or Discord name where we can reach you",
        summary="What do you need help with?",
        hours="How many hours of help you expect to need",
    )
    async def request(self, inter: discord.Interaction, contact: str, summary: str, hours: app_commands.Range[int, 1, 24]) -> None:
        lang = language_for(inter)
        if not await self._ensure_concierge_plan(inter):
            return
        service = _service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        result = await service.create_request(
            inter.guild.id if inter.guild else 0,
            contact=contact,
            summary=summary,
            hours=int(hours),
            actor_id=inter.user.id if inter.user else None,
            actor_name=str(inter.user),
            guild_name=inter.guild.name if inter.guild else None,
        )
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not result:
            await inter.followup.send(view=plain(t("I couldn't send your request. Please try again later.", lang)), ephemeral=True)
            return
        usage = result.get("usage")
        embed = factory.success(
            t("Request sent", lang),
            t("We usually reply within 2 working days, paid plans first.", lang),
        )
        request_id = result.get("requestId")
        embed.add_field(name=t("Contact", lang), value=contact or "–", inline=True)
        embed.add_field(name=t("Hours", lang), value=str(hours), inline=True)
        if request_id:
            embed.add_field(name=t("Request number", lang), value=f"`{request_id}`", inline=False)
        if usage:
            remaining = usage.get("remaining")
            if remaining is not None:
                embed.add_field(name=t("Hours left", lang), value=str(remaining), inline=False)
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log(inter, action="request", metadata={"hours": int(hours)})

    @concierge.command(name="usage", description="Show how many hours of help are left this month.")
    async def usage(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        if not await self._ensure_concierge_plan(inter):
            return
        service = _service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        usage = await service.fetch_usage(inter.guild.id if inter.guild else 0)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not usage:
            embed = factory.warning(
                t("No hours used yet", lang), t("Once you send a request, you see it here.", lang)
            )
            await inter.followup.send(view=card(embed), ephemeral=True)
            self._log(inter, action="usage_empty")
            return
        remaining = usage.get("remaining")
        total = usage.get("total")
        embed = factory.primary(t("Hours of help", lang))
        embed.add_field(name=t("Hours used", lang), value=str(usage.get("used") or 0), inline=True)
        embed.add_field(name=t("Hours left", lang), value=str(remaining if remaining is not None else "∞"), inline=True)
        if total is not None:
            embed.add_field(name=t("Hours per month", lang), value=str(total), inline=True)
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log(inter, action="usage_view", metadata={"remaining": remaining})

    @concierge.command(name="resolve", description="Team only: mark a request as done.",
                       extras=about(staff=True))
    @app_commands.describe(
        request_id="Number of the request",
        note="How it was solved",
    )
    async def resolve(self, inter: discord.Interaction, request_id: str, note: Optional[str] = None) -> None:
        lang = language_for(inter)
        if not self._is_staff(inter):
            await inter.response.send_message(view=plain(t("Only our team can do this.", lang)), ephemeral=True)
            return
        service = _service(self.bot)
        if not getattr(service, "enabled", False):
            await inter.response.send_message(view=plain(t(MSG_UNAVAILABLE, lang)), ephemeral=True)
            return
        await inter.response.defer(ephemeral=True)
        result = await service.close_request(
            inter.guild.id if inter.guild else 0,
            request_id,
            actor_id=inter.user.id if inter.user else 0,
            actor_name=str(inter.user),
            note=note,
        )
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not result:
            await inter.followup.send(view=plain(t("I couldn't change this request. Please check the number.", lang)), ephemeral=True)
            return
        embed = factory.success(t("Request done", lang), f"`{request_id}`")
        await inter.followup.send(view=card(embed), ephemeral=True)
        self._log(inter, action="resolve", metadata={"requestId": request_id})


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ConciergeCommands(bot))
