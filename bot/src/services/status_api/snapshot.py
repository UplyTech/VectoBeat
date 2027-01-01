"""The numbers of this moment."""

from __future__ import annotations

import asyncio
import asyncio.subprocess
import math
import statistics
from typing import Any, Dict, List, Optional, Tuple

from src.services.health_service import HealthState
from src.utils.command_feed import reference, version
from src.utils.i18n import texts_version
from src.utils.part import Part


class Snapshot(Part):
    """The numbers of this moment."""

    async def _snapshot(self) -> Dict[str, Any]:
        loop = asyncio.get_running_loop()
        now = loop.time()
        if self._cache["payload"] and self._cache["expires"] > now:
            return self._cache["payload"]

        async with self._lock:
            current = loop.time()
            if self._cache["payload"] and self._cache["expires"] > current:
                return self._cache["payload"]
            payload = self._build_payload()
            # Persist uptime frequently so offline gaps are reflected in uptimePercent after restarts.
            try:
                await HealthState.persist_async()
            except Exception as e:
                self.logger.warning("Failed to persist health state: %s", e)
            ttl = max(1, int(self.config.cache_ttl_seconds or 5))
            self._cache = {
                "payload": payload,
                "expires": current + ttl,
            }
            return payload

    # ------------------------------------------------------------------ helpers
    def _latency_snapshot(self) -> Tuple[float, float, float, Dict[int, float], Optional[float]]:
        monitor = getattr(self.bot, "latency_monitor", None)
        if monitor:
            snap = monitor.snapshot()
            return snap.average, snap.best, snap.p95, snap.shards, snap.loop_lag_ms

        shard_pairs: List[Tuple[int, Optional[float]]] = getattr(self.bot, "latencies", [])
        shard_lookup: Dict[int, float] = {}
        latencies_ms: List[float] = []
        for shard_id, latency in shard_pairs:
            latency_ms = self._safe_float(latency, 0.0) * 1000
            shard_lookup[shard_id] = round(latency_ms, 2)
            latencies_ms.append(latency_ms)
        if not latencies_ms:
            fallback = self._safe_float(getattr(self.bot, "latency", 0.0), 0.0) * 1000
            latencies_ms = [fallback]
            shard_lookup[0] = round(fallback, 2)

        sorted_vals = sorted(latencies_ms)
        best = sorted_vals[0]
        avg = statistics.mean(sorted_vals)
        p95 = sorted_vals[max(0, int(0.95 * (len(sorted_vals) - 1)))]
        return avg, best, p95, shard_lookup, None

    @staticmethod
    def _safe_int(value: Any, fallback: int = 0) -> int:
        try:
            number = int(value)
        except (TypeError, ValueError):
            return fallback
        return number

    @staticmethod
    def _safe_float(value: Any, fallback: float = 0.0) -> float:
        try:
            number = float(value)
        except (TypeError, ValueError):
            return fallback
        if math.isnan(number) or math.isinf(number):
            return fallback
        return number

    def _sanitize(self, value: Any) -> Any:
        if isinstance(value, dict):
            return {key: self._sanitize(val) for key, val in value.items()}
        if isinstance(value, list):
            return [self._sanitize(item) for item in value]
        if isinstance(value, float):
            if math.isnan(value) or math.isinf(value):
                return 0.0
            return round(value, 6)
        return value

    def _command_reference(self) -> Tuple[List[Dict[str, Any]], str]:
        """Return the public commands and a mark that changes with them. The tree is read again only if it is another one."""
        tree = getattr(self.bot, "tree", None)
        if not tree:
            return [], ""
        loaded = (texts_version(), *(id(command) for command in tree.walk_commands()))
        if loaded != self._commands_loaded:
            entries = reference(tree)
            self._commands_known, self._commands_loaded = (entries, version(entries)), loaded
        return self._commands_known
