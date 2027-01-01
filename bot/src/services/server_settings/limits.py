"""What the plan of a server allows."""

from __future__ import annotations

from typing import TYPE_CHECKING, Any, Iterable, List, Optional, Set, Tuple

from src.services.server_settings.defaults import DEFAULT_SERVER_SETTINGS, SOURCE_ACCESS_POLICIES
from src.services.server_settings.states import QueueCapacity
from src.services.song_filter import check
from src.utils.part import Part
from src.utils.plan_capabilities import get_plan_capabilities
from src.utils.tracks import source_name

if TYPE_CHECKING:
    import lavalink


class PlanLimits(Part):
    """What the plan of a server allows."""

    async def check_queue_capacity(
        self,
        guild_id: int,
        *,
        existing_tracks: int,
        tracks_to_add: int,
    ) -> QueueCapacity:
        """Verify whether ``tracks_to_add`` may be enqueued."""
        state = await self.get_settings(guild_id)
        limit = self._coerce_queue_limit(state.settings.get("queueLimit"))
        plan_cap = self._plan_queue_cap(state.tier or "free")
        if plan_cap is not None and limit > plan_cap:
            self.logger.debug(
                "Queue limit %s exceeds plan cap %s for guild %s; enforcing plan cap.",
                limit,
                plan_cap,
                guild_id,
            )
            limit = plan_cap
        existing = max(0, int(existing_tracks))
        to_add = max(0, int(tracks_to_add))
        remaining = max(0, limit - existing)
        allowed = to_add <= remaining
        return QueueCapacity(
            allowed=allowed,
            limit=limit,
            remaining=remaining,
            tier=state.tier or "free",
        )

    async def source_policy(self, guild_id: int) -> Tuple[str, Optional[Set[str]]]:
        state = await self.get_settings(guild_id)
        base_level = str(state.settings.get("sourceAccessLevel", "core")).lower()
        multi_source_enabled = bool(state.settings.get("multiSourceStreaming"))
        level = base_level if multi_source_enabled else "core"
        allowed = SOURCE_ACCESS_POLICIES.get(level)
        if allowed is None:
            return level, None
        return level, set(allowed)

    async def filter_tracks_for_guild(self, guild_id: int, tracks: Iterable["lavalink.AudioTrack"]) -> Tuple[List["lavalink.AudioTrack"], Optional[Set[str]], str]:
        state = await self.get_settings(guild_id)
        snapshot = (await check(state.settings, tracks)).tracks
        level, allowed = await self.source_policy(guild_id)
        if state.settings.get("streamerMode") is True:  # has a stricter list of its own
            allowed = None
        if not allowed:
            return snapshot, None, level
        filtered = [track for track in snapshot if source_name(track) in allowed]
        return filtered, allowed, level

    @staticmethod
    def _clamp_by_order(value: str, allowed: str, order: Tuple[str, ...]) -> str:
        """Clamp an ordered string value to the allowed maximum."""
        try:
            value_index = order.index(value)
        except ValueError:
            value_index = -1
        try:
            allowed_index = order.index(allowed)
        except ValueError:
            allowed_index = -1
        if value_index == -1 or allowed_index == -1:
            return allowed
        return value if value_index <= allowed_index else allowed

    @staticmethod
    def _coerce_queue_limit(value: Any) -> int:
        try:
            limit = int(value)
        except (TypeError, ValueError):
            limit_val = DEFAULT_SERVER_SETTINGS["queueLimit"]
            limit = int(limit_val) if isinstance(limit_val, (int, float, str)) else 500
        return max(1, limit)

    def _plan_queue_cap(self, tier: str) -> Optional[int]:
        plan = get_plan_capabilities(tier or "free")
        raw_value = plan.get("limits", {}).get("queue")
        if isinstance(raw_value, int):
            return max(1, int(raw_value))
        return None
