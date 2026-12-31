"\"\"\"Compliance export commands with scoped permissions.\"\"\""

from __future__ import annotations

from typing import TYPE_CHECKING, cast, Dict, Any, Optional
import io
from datetime import datetime, timezone

import discord
from discord import app_commands
from discord.ext import commands
from typing import TYPE_CHECKING, cast
if TYPE_CHECKING:
    from src.main import VectoBeat

from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.security import SensitiveScope, has_scope, log_sensitive_action

if TYPE_CHECKING:
    from src.services.analytics_export_service import AnalyticsExportService


MSG_GUILD_ONLY = mark("This command only works on a server.")
MSG_ADMIN_ONLY = mark("Only administrators can do this.")


def _service(bot: "VectoBeat") -> AnalyticsExportService:
    svc = getattr(bot, "analytics_export", None)
    if not svc:
        raise RuntimeError("Analytics export service not configured.")
    return svc


class ComplianceCommands(commands.Cog):
    """Expose compliance-friendly exports for privileged staff."""

    help_area = mark("Activity log")
    help_place = 150

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = cast("VectoBeat", bot)

    compliance = app_commands.Group(name="compliance", description="Export or delete the activity log of this server.", guild_only=True)

    def _is_admin(self, inter: discord.Interaction) -> bool:
        user = inter.user if isinstance(inter.user, discord.abc.User) else None
        if has_scope(user, SensitiveScope.COMPLIANCE_EXPORT):
            return True
        if not inter.guild or not user:
            return False
        member = inter.guild.get_member(user.id)
        return bool(member and member.guild_permissions.administrator)

    def _log(self, inter: discord.Interaction, action: str, metadata: Optional[Dict[str, Any]] = None) -> None:
        log_sensitive_action(
            self.bot,
            scope=SensitiveScope.COMPLIANCE_EXPORT,
            action=action,
            guild=inter.guild,
            user=inter.user if isinstance(inter.user, discord.abc.User) else None,
            metadata=metadata,
        )

    @compliance.command(name="export", description="Get the activity log of this server as a file.")
    @app_commands.describe(include_historic="Also include older entries")
    async def export(self, inter: discord.Interaction, include_historic: bool = True) -> None:
        lang = language_for(inter)
        if not self._is_admin(inter):
            await inter.response.send_message(view=plain(t(MSG_ADMIN_ONLY, lang)), ephemeral=True)
            return
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        service = _service(self.bot)
        if not getattr(service, "settings", None):
            await inter.response.send_message(
                view=plain(t("Exports are not available right now. Please try again later.", lang)), ephemeral=True
            )
            return
        await inter.response.defer(ephemeral=True)
        payload = await service.export_snapshot(inter.guild.id, include_historic=include_historic)
        if payload is None:
            await inter.followup.send(
                view=plain(t("Exports come with the Pro plan and higher.", lang)),
                ephemeral=True,
            )
            return
        if not payload:
            await inter.followup.send(view=plain(t("The activity log is empty.", lang)), ephemeral=True)
            self._log(inter, action="export_empty")
            return
        timestamp = datetime.now(timezone.utc).strftime("%Y%m%d-%H%M%S")
        filename = f"compliance-{inter.guild.id}-{timestamp}.jsonl"
        buffer = io.BytesIO(payload.encode("utf-8"))
        file = discord.File(buffer, filename=filename)
        embed = EmbedFactory(inter.guild.id, lang).success(
            t("Your export is ready", lang), t("The attached file has one entry per line (JSONL).", lang)
        )
        await inter.followup.send(view=card(embed, files=[file]), file=file, ephemeral=True)
        self._log(inter, action="export", metadata={"bytes": len(payload)})

    @compliance.command(name="delete", description="Delete the activity log of this server for good (GDPR).")
    @app_commands.describe(confirm="Type CONFIRM to delete everything")
    async def delete(self, inter: discord.Interaction, confirm: str) -> None:
        lang = language_for(inter)
        if not self._is_admin(inter):
            await inter.response.send_message(view=plain(t(MSG_ADMIN_ONLY, lang)), ephemeral=True)
            return
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        if confirm != "CONFIRM":
            await inter.response.send_message(
                view=plain(t("Nothing was deleted. Type `CONFIRM` to delete the activity log.", lang)), ephemeral=True
            )
            return

        service = _service(self.bot)
        await service.delete_data(inter.guild.id)

        embed = EmbedFactory(inter.guild.id, lang).success(
            t("Activity log deleted", lang), t("All entries and exports are gone.", lang)
        )
        await inter.response.send_message(view=card(embed), ephemeral=True)
        self._log(inter, action="delete_data")

    @compliance.command(name="status", description="Show whether the activity log is on and can be exported.")
    async def status(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        # Check Profile
        profile_manager = getattr(self.bot, "profile_manager", None)
        profile = profile_manager.get(inter.guild.id) if profile_manager else None
        compliance_mode = getattr(profile, "compliance_mode", False)

        # Check Tier
        settings = getattr(self.bot, "server_settings", None)
        tier = await settings.tier(inter.guild.id) if settings else "free"
        can_export = tier in {"pro", "enterprise"}

        embed = EmbedFactory(inter.guild.id, lang).primary(t("Activity log", lang))
        recording = t("✅ On", lang) if compliance_mode else t("❌ Off", lang)
        export = t("✅ Possible", lang) if can_export else t("❌ From the Pro plan", lang)
        embed.add_field(name=t("Recording", lang), value=recording, inline=True)
        embed.add_field(name=t("Export", lang), value=export, inline=True)
        embed.add_field(name=t("Plan", lang), value=tier.title(), inline=True)

        await inter.response.send_message(view=card(embed), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(ComplianceCommands(bot))
