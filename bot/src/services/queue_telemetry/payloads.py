"""How much a server sends, depending on its choice."""

from __future__ import annotations

import time
from typing import Any, Dict, Optional, Tuple, Set

from src.utils.part import Part


class TelemetryPayloads(Part):
    """How much a server sends, depending on its choice."""

    async def _analytics_mode(self, guild_id: int) -> str:
        cached = self._mode_cache.get(guild_id)
        now = time.time()
        if cached and cached[1] > now:
            return cached[0]
        try:
            mode = await self._settings.analytics_mode(guild_id)
        except Exception:
            mode = "basic"
        self._mode_cache[guild_id] = (mode, now + self.MODE_CACHE_TTL)
        return mode

    def _apply_policy(self, payload: Dict[str, Any], mode: str) -> Optional[Dict[str, Any]]:
        if mode == "basic":
            return self._basic_payload(payload)
        if mode == "predictive":
            return self._predictive_payload(payload)
        return payload

    def _basic_payload(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        summary: Dict[str, Any] = {}
        for key, value in payload.items():
            if isinstance(value, (str, int, float, bool)):
                summary[key] = value
            elif isinstance(value, dict):
                for nested_key, nested_value in value.items():
                    if isinstance(nested_value, (str, int, float, bool)):
                        summary[f"{key}_{nested_key}"] = nested_value
            elif isinstance(value, list):
                summary[f"{key}_count"] = len(value)
        if not summary:
            summary["note"] = "details redacted"
        return summary

    def _predictive_payload(self, payload: Dict[str, Any]) -> Dict[str, Any]:
        enriched = dict(payload)
        hints: Dict[str, Any] = {}
        queue_length = payload.get("queue_length")
        if isinstance(queue_length, (int, float)):
            hints["remainingTracks"] = int(queue_length)
        queue_duration = payload.get("queue_duration_ms")
        if isinstance(queue_duration, (int, float)) and queue_duration > 0:
            hints["projectedIdleSeconds"] = max(0, int(queue_duration / 1000))
        track = payload.get("track")
        if isinstance(track, dict):
            duration = track.get("duration")
            if isinstance(duration, (int, float)):
                hints.setdefault("nowPlaying", {})["lengthSeconds"] = int(duration / 1000)
        if hints:
            enriched["predictive"] = hints
        return enriched

    async def _webhook_preferences(self, guild_id: int) -> Tuple[bool, Set[str]]:
        cached = self._webhook_cache.get(guild_id)
        now = time.time()
        if cached and cached[2] > now:
            return cached[0], cached[1]
        try:
            enabled, allowed = await self._settings.webhook_preferences(guild_id)
        except Exception:
            enabled, allowed = False, set()
        self._webhook_cache[guild_id] = (enabled, allowed, now + self.MODE_CACHE_TTL)
        return enabled, allowed
