"""Fades and quality of the sound."""

from __future__ import annotations

import logging
import asyncio
from typing import Optional

import lavalink

from src.configs.settings import CONFIG
from src.services import seats
from src.services.lavalink.player import VectoPlayer
from src.services.server_settings.states import GuildSettingsState
from src.utils.part import Part

logger = logging.getLogger(__name__)


class MusicSound(Part):
    """Fades and quality of the sound."""

    # ------------------------------------------------------------------ Crossfade helpers
    def _cancel_fade_task(self, guild_id: int) -> None:
        task = self._fade_tasks.pop(seats.place(guild_id), None)
        if task and not task.done():
            task.cancel()

    async def _get_server_settings_state(self, player: VectoPlayer) -> Optional[GuildSettingsState]:
        """Fetch the cached server settings for ``player.guild_id``."""
        service = getattr(self.bot, "server_settings", None)
        if not service:
            return None
        try:
            return await service.get_settings(player.guild_id)
        except Exception as exc:  # pragma: no cover - defensive around network/cache errors
            logger.debug("Server settings fetch failed for guild %s: %s", player.guild_id, exc)
            return None

    async def _apply_playback_quality(
        self,
        player: VectoPlayer,
        state: Optional[GuildSettingsState] = None,
        *,
        fetch_if_missing: bool = True,
    ) -> None:
        """Apply playback-quality filters based on the guild's server settings."""
        if state is None and fetch_if_missing:
            state = await self._get_server_settings_state(player)

        quality_source = state.settings if state else {}
        quality = str(quality_source.get("playbackQuality") or "standard").lower()
        cached = player.fetch("playback_quality_mode")
        if cached == quality:
            return

        player.store("playback_quality_mode", quality)
        try:
            if quality == "hires":
                await player.remove_filter(lavalink.LowPass)
                logger.debug("Applied hi-res playback profile for guild %s", player.guild_id)
            else:
                await player.set_filter(lavalink.LowPass(smoothing=20.0))
                logger.debug("Applied standard playback profile for guild %s", player.guild_id)
        except Exception as exc:
            logger.warning("Failed to set playback quality '%s' for guild %s: %s", quality, player.guild_id, exc)

    def _crossfade_enabled(self, state: Optional[GuildSettingsState]) -> bool:
        """Return whether crossfade should be active for the given state."""
        if state and "autoCrossfade" in state.settings:
            return bool(state.settings.get("autoCrossfade"))
        return CONFIG.crossfade.enabled and CONFIG.crossfade.duration_ms > 0

    async def _ramp_volume(self, player: VectoPlayer, start: int, end: int) -> None:
        """Adjust volume gradually from ``start`` to ``end``."""
        steps = max(1, CONFIG.crossfade.fade_steps)
        duration = max(100, CONFIG.crossfade.duration_ms)
        delay = duration / steps / 1000
        delta = (end - start) / steps
        current = start
        for _ in range(steps):
            current += delta
            vol = int(max(0, min(200, current)))
            try:
                await player.set_volume(vol)
            except Exception:
                return
            await asyncio.sleep(delay)

    async def _schedule_fade_out(self, player: VectoPlayer, track: lavalink.AudioTrack) -> None:
        """Wait until the end of the track and fade out before transition."""
        duration = getattr(track, "duration", 0) or 0
        fade_ms = min(CONFIG.crossfade.duration_ms, max(0, duration))
        if duration <= fade_ms or fade_ms <= 0:
            return
        identifier = getattr(track, "identifier", None)
        wait = max((duration - fade_ms) / 1000, 0)
        await asyncio.sleep(wait)
        if getattr(player, "current", None) is None or getattr(player.current, "identifier", None) != identifier:
            return
        start_volume = player.volume
        floor = max(0, min(player.volume, CONFIG.crossfade.floor_volume))
        await self._ramp_volume(player, int(start_volume), int(floor))
        player.store("crossfade_restore_volume", start_volume)

    async def _apply_adaptive_mastering(self, player: VectoPlayer) -> None:
        """Apply adaptive mastering EQ if enabled in guild profile."""
        profile_manager = getattr(self.bot, "profile_manager", None)
        if not profile_manager:
            return

        profile = profile_manager.get(player.guild_id)
        enabled = getattr(profile, "adaptive_mastering", False)

        cached = player.fetch("adaptive_mastering_enabled")
        if cached == enabled:
            return

        player.store("adaptive_mastering_enabled", enabled)
        try:
            if enabled:
                # "Mastering" EQ: Slight V-shape for clarity and punch
                bands = [
                    (0, 0.15), (1, 0.1), (2, 0.05),   # Lows
                    (12, 0.05), (13, 0.1), (14, 0.15) # Highs
                ]
                await player.set_filter(lavalink.Equalizer(bands))  # type: ignore[arg-type]
                logger.debug("Applied adaptive mastering for guild %s", player.guild_id)
            else:
                await player.remove_filter(lavalink.Equalizer)
                logger.debug("Removed adaptive mastering for guild %s", player.guild_id)
        except Exception as exc:
            logger.warning("Failed to toggle adaptive mastering for guild %s: %s", player.guild_id, exc)
