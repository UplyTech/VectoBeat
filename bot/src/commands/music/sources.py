"""Allows or refuses the sources songs may come from."""

from __future__ import annotations

from typing import List, Optional, Set

import discord
import lavalink

from src.commands.shared.common import MSG_MEMBER_UNKNOWN
from src.services.song_filter import Filtered, check
from src.utils.i18n import language_for, t, tn
from src.utils.part import Part


class Sources(Part):
    """Allows or refuses the sources songs may come from."""

    async def _collaboration_guard(self, inter: discord.Interaction, mode: str = "auto") -> Optional[str]:
        """Return an error if this person may not add songs."""
        service = self._settings_service()
        if not service or not inter.guild or mode in ("everyone", "vote"):
            return None
        if mode == "auto" and await service.is_collaborative(inter.guild.id):
            return None

        lang = language_for(inter, public=True)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if member.guild_permissions.manage_guild or member.guild_permissions.administrator:
            return None
        manager = getattr(self.bot, "dj_permissions", None)
        if manager and (manager.is_dj if mode == "dj" else manager.has_access)(inter.guild.id, member):
            return None

        if manager:
            role_ids = manager.get_roles(inter.guild.id)
            mentions = []
            for role_id in role_ids:
                role = inter.guild.get_role(role_id)
                if role:
                    mentions.append(role.mention)
            if mentions:
                roles = ", ".join(mentions)
                return t(
                    "Only people with a DJ role ({roles}) or the `Manage Server` permission can add songs here.",
                    lang,
                    roles=roles,
                )
        return t(
            "Only DJs can add songs here. An admin can open the queue for everyone with `/settings collaborative`.",
            lang,
        )

    async def _apply_source_policy(
        self,
        guild: Optional[discord.Guild],
        tracks: List[lavalink.AudioTrack],
    ) -> tuple[List[lavalink.AudioTrack], Optional[Set[str]]]:
        service = self._settings_service()
        if not service or not guild or not tracks:
            return tracks, None
        filtered, allowed, _level = await service.filter_tracks_for_guild(guild.id, tracks)
        return filtered, allowed

    @staticmethod
    def _format_allowed_sources(allowed: Optional[Set[str]], lang: str) -> str:
        if not allowed:
            return t("all sources", lang)
        return ", ".join(sorted(name.replace("_", " ").title() for name in allowed))

    def _source_policy_blocked(self, allowed: Optional[Set[str]], lang: str) -> str:
        return t(
            "This server can only play songs from these sources: {sources}.",
            lang,
            sources=self._format_allowed_sources(allowed, lang),
        )

    def _source_policy_warning(self, removed: int, allowed: Optional[Set[str]], lang: str) -> str:
        return tn(
            "{count} song was left out. This server can only play songs from these sources: {sources}.",
            "{count} songs were left out. This server can only play songs from these sources: {sources}.",
            removed,
            lang,
            sources=self._format_allowed_sources(allowed, lang),
        )

    async def _filter_songs(self, inter: discord.Interaction, tracks: List[lavalink.AudioTrack]) -> Filtered:
        assert inter.guild is not None
        service = self._settings_service()
        if not service:
            return Filtered(tracks)
        return await check((await service.get_settings(inter.guild.id)).settings, tracks)
