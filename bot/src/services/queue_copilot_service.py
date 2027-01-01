"""Queue Copilot: lightweight queue hygiene, loudness smoothing, and premium slot protection."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict, Iterable, Optional, cast

import lavalink

from src.services.queue_copilot.tidying import QueueTidying
from src.services.server_settings_service import ServerSettingsService
from src.services.voting.rules import PLAN_SONG_MS


class QueueCopilotService(QueueTidying):
    """Maintains healthy queues and smoother playback across guilds."""

    PREMIUM_TIERS = {"pro", "enterprise"}
    DEFAULT_TARGET_VOLUME = 100
    PREMIUM_SLOTS = 2
    TRACK_LIMITS_MS = PLAN_SONG_MS

    def __init__(self, settings: ServerSettingsService) -> None:
        self.settings = settings
        self.logger = logging.getLogger("VectoBeat.QueueCopilot")

    async def _tier(self, guild_id: int) -> str:
        try:
            state = await self.settings.get_settings(guild_id)
            return (state.tier or "free").lower()
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.debug("Failed to resolve tier for guild %s: %s", guild_id, exc)
            return "free"

    async def on_tracks_added(
        self, player: lavalink.DefaultPlayer, added_tracks: Iterable[lavalink.AudioTrack], guild_id: Optional[int] = None
    ) -> Dict[str, Any]:
        """Apply hygiene immediately after tracks are added."""
        guild_id = cast(int, guild_id or getattr(player, "guild_id", 0) or 0)
        tier = await self._tier(guild_id)
        summary: Dict[str, Any] = {"tier": tier}
        removed = self._dedupe_queue(player)
        trimmed = self._trim_long_tracks(player, tier)
        reserved, moved = self._protect_premium_slots(player, tier)

        actions = []
        if removed:
            actions.append(f"deduped:{removed}")
        if trimmed:
            actions.append(f"trimmed:{trimmed}")
        if moved:
            actions.append(f"reserved:{reserved}")

        if actions:
            summary["actions"] = actions
        return summary

    async def on_track_start(self, player: lavalink.DefaultPlayer, _track: lavalink.AudioTrack) -> None:
        """Smooth volume and re-run hygiene when a track starts."""
        tier = await self._tier(getattr(player, "guild_id", 0))
        self._dedupe_queue(player)
        self._protect_premium_slots(player, tier)
        if player.fetch("auto_crossfade_active"):
            return
        await self._smooth_volume(player)

    async def _smooth_volume(self, player: lavalink.DefaultPlayer) -> None:
        """Clamp volume gently toward a sane target to avoid loudness spikes."""
        target = int(player.fetch("default_volume") or self.DEFAULT_TARGET_VOLUME)
        current = int(getattr(player, "volume", target) or target)
        if abs(target - current) <= 8:
            return

        steps = 8
        delta = (target - current) / steps
        delay = 0.05
        for _ in range(steps):
            current += delta
            vol = int(max(20, min(150, round(current))))
            try:
                await player.set_volume(vol)
            except Exception:
                return
            await asyncio.sleep(delay)
