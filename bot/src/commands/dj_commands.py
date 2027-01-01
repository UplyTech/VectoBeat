"""Slash commands for configuring DJ permissions and viewing audit logs."""

from __future__ import annotations

from typing import cast
from typing import TYPE_CHECKING

import discord
from discord import app_commands
from discord.ext import commands

from src.commands.dj.roles import DJRoles
from src.services.dj_permission_service import DJPermissionManager
from src.utils.cards import card, plain
from src.utils.command_topics import SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t

if TYPE_CHECKING:
    from src.main import VectoBeat


def _manager(bot: "VectoBeat") -> DJPermissionManager:
    manager = getattr(bot, "dj_permissions", None)
    if not manager:
        raise RuntimeError("DJPermissionManager not initialised on bot.")
    return manager


class DJCommands(DJRoles, commands.Cog):
    """Guild-level DJ role configuration and auditing helpers."""

    help_area = mark("DJ roles")
    help_place = 80

    def __init__(self, bot: commands.Bot):
        self.bot = cast("VectoBeat", bot)

    dj = app_commands.Group(
        name="dj",
        description="Decide who may skip, stop and sort.",
        guild_only=True,
    )

    # ------------------------------------------------------------------ commands
    @dj.command(name="show", description="Show the DJ roles and the latest actions.")
    async def show(self, inter: discord.Interaction) -> None:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t("This command only works on a server.", lang)), ephemeral=True)
            return

        manager = _manager(self.bot)
        roles = manager.get_roles(inter.guild.id)
        embed = factory.primary(t("DJ roles", lang))
        if roles:
            embed.add_field(name=t("Roles", lang), value=self._role_mentions(inter.guild, roles, lang), inline=False)
        else:
            everyone = t("There is no DJ role, so everyone may skip, stop and sort.", lang)
            embed.add_field(name=t("Roles", lang), value=everyone, inline=False)

        actions = manager.recent_actions(inter.guild.id, limit=5)
        if actions:
            lines = []
            for entry in actions:
                timestamp = entry.get("ts")
                user_id = entry.get("user_id")
                action = self._action_text(str(entry.get("action") or ""), str(entry.get("details") or ""), lang)
                ts_fmt = f"<t:{timestamp}:R>" if timestamp else ""
                user_fmt = f"<@{user_id}>" if user_id else t("Someone", lang)
                lines.append(f"{ts_fmt} {user_fmt} {action}")
            embed.add_field(name=t("Latest actions", lang), value="\n".join(lines), inline=False)
        else:
            embed.add_field(name=t("Latest actions", lang), value=t("None yet", lang), inline=False)

        await inter.response.send_message(view=card(embed), ephemeral=True)

    @dj.command(name="add-role", description="Make a role a DJ role.",
                extras=about(topic=SET_UP, place=2, words="rights roles permission rechte rolle", example="Crew"))
    @app_commands.describe(role="Who has this role becomes a DJ")
    async def add_role(self, inter: discord.Interaction, role: discord.Role) -> None:
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        assert inter.guild is not None

        manager = _manager(self.bot)
        await manager.add_role(inter.guild.id, role.id)
        await manager.record_action(
            inter.guild.id,
            inter.user,
            "config:add-role",
            details=role.name,
        )
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        embed = factory.success(
            t("DJ role added", lang), t("{role} may skip, stop and sort now.", lang, role=role.mention)
        )
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @dj.command(name="remove-role", description="Remove a role from the DJ roles.")
    @app_commands.describe(role="Who has this role is no longer a DJ")
    async def remove_role(self, inter: discord.Interaction, role: discord.Role) -> None:
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        assert inter.guild is not None

        manager = _manager(self.bot)
        await manager.remove_role(inter.guild.id, role.id)
        await manager.record_action(
            inter.guild.id,
            inter.user,
            "config:remove-role",
            details=role.name,
        )
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        embed = factory.success(
            t("DJ role removed", lang), t("{role} is no longer a DJ role.", lang, role=role.mention)
        )
        await inter.response.send_message(view=card(embed), ephemeral=True)

    @dj.command(name="clear", description="Remove all DJ roles, so that everyone may skip, stop and sort.")
    async def clear(self, inter: discord.Interaction) -> None:
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return
        assert inter.guild is not None

        manager = _manager(self.bot)
        await manager.set_roles(inter.guild.id, [])
        await manager.record_action(
            inter.guild.id,
            inter.user,
            "config:clear-roles",
        )
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        embed = factory.warning(
            t("All DJ roles removed", lang), t("Everyone may skip, stop and sort until you add a DJ role again.", lang)
        )
        await inter.response.send_message(view=card(embed), ephemeral=True)


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(DJCommands(bot))
