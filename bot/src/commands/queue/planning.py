"""What the plan of the server allows for queues and playlists."""

from __future__ import annotations

from typing import Optional
from urllib.parse import urlparse

import discord
import lavalink

from src.commands.queue.common import MSG_GUILD_ONLY, MSG_MEMBER_UNKNOWN, PLAN_LABELS
from src.services.playlists.errors import PLAYLIST_STORAGE_LIMITS
from src.services.playlist_service import PlaylistService
from src.utils.i18n import language_for, t, tn
from src.utils.part import Part
from src.utils.time import ms_to_clock


class Planning(Part):
    """What the plan of the server allows for queues and playlists."""

    async def _playlist_sync_enabled(self, guild_id: int) -> bool:
        service = self._settings_service()
        if not service:
            return False
        try:
            state = await service.get_settings(guild_id)
        except Exception as exc:  # pragma: no cover - network calls
            if self.bot.logger:
                self.bot.logger.debug("Failed to fetch server settings for playlist sync (%s): %s", guild_id, exc)
            return False
        tier = (state.tier or "free").lower()
        if tier not in {"starter", "pro", "enterprise"}:
            return False
        return bool(state.settings.get("playlistSync"))

    @staticmethod
    def _looks_like_url(value: str) -> bool:
        try:
            parsed = urlparse(value.strip())
        except ValueError:
            return False
        return parsed.scheme in {"http", "https"} and bool(parsed.netloc)

    def _queue_summary(self, player: lavalink.DefaultPlayer, lang: str) -> str:
        """Summarise queue length and remaining playtime."""
        total_tracks = len(player.queue)
        duration = sum(track.duration or 0 for track in player.queue)
        duration += max((player.current.duration - player.position) if player.current else 0, 0)
        songs = tn("{count} song", "{count} songs", total_tracks, lang)
        return f"{songs} • {t('{time} left', lang, time=ms_to_clock(duration))}"

    @staticmethod
    def _plan_label(tier: str) -> str:
        return PLAN_LABELS.get(tier, tier.title())

    def _playlist_limit_message(self, tier: str, limit: int, lang: str) -> str:
        return t(
            "The {plan} plan holds up to {limit} playlists. Delete one you no longer need or switch to a bigger plan.",
            lang,
            plan=self._plan_label(tier),
            limit=limit,
        )

    def _playlist_service(self) -> PlaylistService:
        service = getattr(self.bot, "playlist_service", None)
        if not service:
            raise RuntimeError("PlaylistService not initialised on bot.")
        return service

    async def _playlist_plan_state(self, guild_id: int) -> tuple[str, int]:
        service = self._settings_service()
        if not service:
            return "free", PLAYLIST_STORAGE_LIMITS["free"]
        state = await service.get_settings(guild_id)
        tier = (state.tier or "free").lower()
        cap = PLAYLIST_STORAGE_LIMITS.get(tier, PLAYLIST_STORAGE_LIMITS["starter"])
        return tier, cap

    @staticmethod
    def _ensure_manage_guild(inter: discord.Interaction) -> Optional[str]:
        """Ensure the invoking member can manage the guild."""
        lang = language_for(inter)
        if not inter.guild:
            return t(MSG_GUILD_ONLY, lang)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            return t(MSG_MEMBER_UNKNOWN, lang)
        if not member.guild_permissions.manage_guild:
            return t("You need the `Manage Server` permission for this.", lang)
        return None
