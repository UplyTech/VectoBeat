"""Slash commands for orchestrating chaos drills."""

from __future__ import annotations

from typing import Optional

import discord
from discord import app_commands
from discord.ext import commands
from typing import TYPE_CHECKING, cast
if TYPE_CHECKING:
    from src.main import VectoBeat

from src.services.chaos_service import ChaosService
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t


def _service(bot: "VectoBeat") -> ChaosService:
    service = getattr(bot, "chaos_service", None)
    if not service:
        raise RuntimeError("Chaos service not initialised.")
    return service


class ChaosCommands(commands.Cog):
    """Allow administrators to trigger or inspect chaos drills."""

    help_area = mark("Failure drills")
    help_place = 910
    help_staff = True

    def __init__(self, bot: commands.Bot):
        self.bot = cast("VectoBeat", bot)

    chaos = app_commands.Group(name="chaos", description="Test how I cope with failures.", guild_only=True)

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

    @chaos.command(name="status", description="Show the latest drills and how often they run.")
    async def status(self, inter: discord.Interaction) -> None:
        service = _service(self.bot)
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        embed = factory.primary(t("Failure drills", lang))
        embed.add_field(name=t("Switched on", lang), value="✅" if service.enabled else "❌", inline=True)
        embed.add_field(name=t("Runs every", lang), value=f"`{service.config.interval_minutes} min`", inline=True)
        embed.add_field(name=t("Drills", lang), value=", ".join(service.config.scenarios), inline=False)
        history = service.recent_history()
        if history:
            lines = []
            for scenario, success, (text, values) in reversed(history[-5:]):
                icon = "✅" if success else "❌"
                lines.append(f"{icon} `{scenario}` — {t(text, lang, **values)}")
            embed.add_field(name=t("Latest drills", lang), value="\n".join(lines), inline=False)
        else:
            embed.add_field(name=t("Latest drills", lang), value=t("None yet", lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @chaos.command(name="run", description="Run a drill right now.")
    @app_commands.describe(scenario="Name of the drill, leave it empty for a random one")
    async def run(self, inter: discord.Interaction, scenario: Optional[str] = None) -> None:
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        service = _service(self.bot)
        await inter.response.defer(ephemeral=True)
        if scenario:
            result = await service.run_scenario(scenario, triggered_by=inter.user.display_name)
        else:
            result = await service.run_random(inter.user.display_name)
        name, success, (text, values) = result
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        details = t(text, lang, **values)
        title = t("Drill: {name}", lang, name=name)
        embed = factory.success(title, details) if success else factory.error(details, title)
        await inter.followup.send(view=card(embed), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ChaosCommands(bot))
