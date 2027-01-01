"""Asks for a DJ role where the server wants one."""

from __future__ import annotations

from typing import Optional

import discord
import lavalink

from src.commands.shared.common import (
    MSG_GUILD_ONLY, MSG_MEMBER_UNKNOWN, MSG_NOTHING_PLAYING, MSG_NOT_CONNECTED, MSG_QUIZ,
)
from src.utils.cards import plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part
from src.utils.replies import send_short, short_answer


class DJGuard(Part):
    """Asks for a DJ role where the server wants one."""

    def _require_dj(self, inter: discord.Interaction, *, strict: bool = False) -> Optional[str]:
        """Return an error message if the invoker lacks DJ permissions.

        Without DJ roles everyone passes, unless ``strict`` leaves it to admins.
        """
        lang = language_for(inter, public=True)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        manager = self._dj_manager()
        if not manager:
            return None
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        allowed = manager.is_dj if strict else manager.has_access
        if allowed(inter.guild.id, member):
            return None
        role_ids = manager.get_roles(inter.guild.id)
        mentions = []
        for role_id in role_ids:
            role = inter.guild.get_role(role_id)
            if role:
                mentions.append(role.mention)
        if mentions:
            roles_text = ", ".join(mentions)
            return t(
                "You need a DJ role ({roles}) or the `Manage Server` permission for this.", lang, roles=roles_text
            )
        return t("Only DJs can do this. An admin can choose the DJ roles with `/dj add-role`.", lang)

    async def _prepare_dj_command(self, inter: discord.Interaction, *, check_playing: bool = True, rule: str = "auto") -> tuple[Optional[EmbedFactory], Optional[lavalink.DefaultPlayer]]:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return None, None
        if rule != "everyone" and (error := self._require_dj(inter, strict=rule == "dj")) is not None:
            await send_short(inter, error)
            return None, None
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if not player:
            await short_answer(inter, MSG_NOT_CONNECTED)
            return None, None
        if check_playing and player.fetch("quiz"):
            await short_answer(inter, MSG_QUIZ)
            return None, None
        if check_playing and not player.is_playing:
            await short_answer(inter, MSG_NOTHING_PLAYING)
            return None, None
        return factory, player

    async def _log_dj_action(self, inter: discord.Interaction, action: str, *, details: Optional[str] = None) -> None:
        manager = self._dj_manager()
        if manager and inter.guild:
            await manager.record_action(inter.guild.id, inter.user, action, details=details)
