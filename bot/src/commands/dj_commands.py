"""Slash commands for configuring DJ permissions and viewing audit logs."""

from __future__ import annotations

from typing import Optional

import discord
from discord import app_commands
from discord.ext import commands
from typing import TYPE_CHECKING, cast
if TYPE_CHECKING:
    from src.main import VectoBeat

from src.services.dj_permission_service import DJPermissionManager
from src.utils.cards import card, plain
from src.utils.command_info import SET_UP, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.tracks import LOOP_NAMES

# What the log says about each action. The website records the short names without a prefix.
ACTION_LABELS = {
    "skip": mark("skipped a song"),
    "voteskip": mark("skipped a song by vote"),
    "stop": mark("stopped the music"),
    "pause": mark("paused the music"),
    "resume": mark("continued the music"),
    "volume": mark("changed the volume"),
    "loop": mark("changed what repeats"),
    "timeshift": mark("jumped within the song"),
    "replay": mark("started the song again"),
    "remove": mark("removed a song"),
    "clear": mark("emptied the queue"),
    "shuffle": mark("shuffled the queue"),
    "move": mark("moved a song"),
    "playlist-load": mark("loaded a playlist"),
    "playlist-replace": mark("replaced the queue with a playlist"),
    "config-add-role": mark("added a DJ role"),
    "config-remove-role": mark("removed a DJ role"),
    "config-clear-roles": mark("removed all DJ roles"),
}


def _manager(bot: "VectoBeat") -> DJPermissionManager:
    manager = getattr(bot, "dj_permissions", None)
    if not manager:
        raise RuntimeError("DJPermissionManager not initialised on bot.")
    return manager


class DJCommands(commands.Cog):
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
