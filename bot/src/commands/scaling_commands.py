"""Slash commands exposing auto-scaling status and manual triggers."""

from __future__ import annotations

import discord
from discord import app_commands
from discord.ext import commands
from typing import Any, Dict, Optional, TYPE_CHECKING

from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t

if TYPE_CHECKING:
    from src.services.scaling_service import ScalingService


def _service(bot: commands.Bot) -> ScalingService:
    svc = getattr(bot, "scaling_service", None)
    if not svc:
        raise RuntimeError("Scaling service not initialised on bot.")
    return svc


class ScalingCommands(commands.Cog):
    """Expose scaling status and allow privileged manual evaluations."""

    help_area = mark("Automatic scaling")
    help_place = 900
    help_staff = True

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot

    scaling = app_commands.Group(name="scaling", description="See and check how many machines run the bot.", guild_only=True)

    @staticmethod
    def _ensure_admin(inter: discord.Interaction) -> bool:
        if not inter.guild:
            return False
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        return isinstance(member, discord.Member) and member.guild_permissions.administrator

    @staticmethod
    def _target(desired: Dict[str, Any], lang: str) -> str:
        return t(
            "Shards: {shards} • Music servers: {nodes}",
            lang,
            shards=desired.get("shards"),
            nodes=desired.get("lavalink_nodes"),
        )

    @scaling.command(name="status", description="Show the state of automatic scaling.")
    async def status(self, inter: discord.Interaction) -> None:
        service = _service(self.bot)
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        info = service.status()
        embed = factory.primary(t("Automatic scaling", lang))
        embed.add_field(name=t("Switched on", lang), value="✅" if info["enabled"] else "❌", inline=True)
        embed.add_field(name=t("Provider", lang), value=info.get("provider", "–"), inline=True)
        embed.add_field(name=t("Address", lang), value=info.get("endpoint", "–"), inline=False)
        payload: Optional[Dict[str, Any]] = info.get("last_payload")
        if payload:
            desired: Dict[str, Any] = payload.get("desired", {})
            metrics: Dict[str, Any] = payload.get("metrics", {})
            embed.add_field(
                name=t("Last target", lang),
                value=self._target(desired, lang),
                inline=False,
            )
            embed.add_field(
                name=t("Load at that time", lang),
                value=t(
                    "Servers: {servers} • Playing music: {players}",
                    lang,
                    servers=metrics.get("guilds"),
                    players=metrics.get("active_players"),
                ),
                inline=False,
            )
        response = info.get("last_response")
        if response:
            embed.add_field(name=t("Last answer", lang), value=response, inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @scaling.command(name="evaluate", description="Check right now whether more machines are needed.")
    async def evaluate(self, inter: discord.Interaction) -> None:
        if not self._ensure_admin(inter):
            await inter.response.send_message(
                view=plain(t("Only administrators can do this.", language_for(inter))), ephemeral=True
            )
            return
        service = _service(self.bot)
        await inter.response.defer(ephemeral=True)
        payload = await service.evaluate(trigger="manual")
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not payload:
            embed = factory.warning(t("Nothing to do", lang), t("The current number is right for the load.", lang))
        else:
            desired = payload.get("desired", {})
            embed = factory.success(t("Change requested", lang), self._target(desired, lang))
        await inter.followup.send(view=card(embed), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ScalingCommands(bot))
