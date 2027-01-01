"""Applies changed rules of a server to the music that is already playing."""

from __future__ import annotations

import lavalink

from src.services import seats
from src.services.profile_service import start_volume
from src.utils.part import Part


class Policies(Part):
    """Applies changed rules of a server to the music that is already playing."""

    async def _reapply_all_server_policies(self) -> None:
        """Re-apply playback/queue policies to all active players."""
        lavalink_client = getattr(self.bot, "lavalink", None)
        if not lavalink_client:
            return
        players = list(getattr(lavalink_client.player_manager, "players", {}).values())
        for player in players:
            await self._reapply_guild_server_policies(player.guild_id)

    async def _reapply_guild_server_policies(self, guild_id: int) -> None:
        """Apply current control-panel settings to every player of a guild."""
        for seat in seats.seats_on(self.bot, guild_id):
            with seats.acting(seat):
                await self._reapply_to_player(guild_id)

    async def _reapply_to_player(self, guild_id: int) -> None:
        """Apply current control-panel settings (volume/quality/queue) to a guild's player."""
        lavalink_client = getattr(self.bot, "lavalink", None)
        if not lavalink_client:
            return
        player = lavalink_client.player_manager.get(guild_id)
        if not player:
            return
        settings_service = getattr(self.bot, "server_settings", None)
        profile_manager = getattr(self.bot, "profile_manager", None)
        if settings_service:
            try:
                state = await settings_service.get_settings(guild_id)
            except Exception:
                state = None
        else:
            state = None

        # Playback quality
        quality_source = state.settings if state else {}
        quality = str(quality_source.get("playbackQuality") or "standard").lower()
        cached = player.fetch("playback_quality_mode")
        if quality != cached:
            player.store("playback_quality_mode", quality)
            try:
                if quality == "hires":
                    await player.remove_filter(lavalink.LowPass)
                else:
                    await player.set_filter(lavalink.LowPass(smoothing=20.0))
            except Exception as exc:  # pragma: no cover - best effort
                self.logger.debug("Failed to reapply playback quality for guild %s: %s", guild_id, exc)

        # Volume defaults
        desired_volume = settings_service.global_default_volume() if settings_service else None
        if profile_manager:
            try:
                desired_volume = start_volume(self.bot, guild_id)
            except Exception as exc:  # pragma: no cover - best effort
                self.logger.debug("Failed to read the volume of guild %s: %s", guild_id, exc)
        if desired_volume is not None and player.volume != desired_volume:
            try:
                await player.set_volume(int(desired_volume))
            except Exception as exc:  # pragma: no cover - best effort
                self.logger.debug("Failed to set desired volume for guild %s: %s", guild_id, exc)

        # Queue limits: trim if the queue exceeds the current cap.
        try:
            raw_limit = settings_service._coerce_queue_limit(state.settings.get("queueLimit") if state else None) if settings_service else None
            plan_cap = settings_service._plan_queue_cap(state.tier if state else "free") if settings_service else None
            if raw_limit is not None:
                effective_limit = min(raw_limit, plan_cap) if plan_cap else raw_limit
                queue = getattr(player, "queue", None)
                if queue is not None and len(queue) > effective_limit:
                    # keep the earliest items, drop the overflow
                    overflow = len(queue) - effective_limit
                    del queue[-overflow:]
                    self.logger.info(
                        "Trimmed queue to %s items for guild %s after settings update (dropped %s).",
                        effective_limit,
                        guild_id,
                        overflow,
                    )
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.debug("Failed to reconcile queue limit for guild %s: %s", guild_id, exc)
