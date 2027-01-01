"""Reads the numbers that the info commands show."""

from __future__ import annotations

import asyncio
import os
import statistics
import time
from typing import Any, Optional, Tuple

from src.commands.info.common import psutil
from src.utils.part import Part


class Measuring(Part):
    """Reads the numbers that the info commands show."""

    @staticmethod
    def _process_metrics() -> Tuple[Optional[float], Optional[float]]:
        """Return a tuple of (cpu_percent, memory_mb)."""
        if psutil:
            proc = psutil.Process(os.getpid())
            with proc.oneshot():
                cpu_percent = proc.cpu_percent(interval=0.0)
                mem_mb = proc.memory_full_info().uss / (1024**2)
            return cpu_percent, mem_mb
        try:  # pragma: no cover - platform specific fallback
            import resource  # type: ignore
            usage = resource.getrusage(resource.RUSAGE_SELF)  # type: ignore
            mem_mb = usage.ru_maxrss / 1024
            return None, mem_mb
        except Exception:
            return None, None

    def _lavalink_metrics(self) -> Tuple[int, int, int]:
        """Return Lavalink metrics (players, active players, queued tracks)."""
        lavalink = getattr(self.bot, "lavalink", None)
        if not lavalink:
            return 0, 0, 0
        players = list(lavalink.player_manager.players.values())
        total_players = len(players)
        active_players = sum(1 for p in players if p.is_playing)
        queued_tracks = sum(len(getattr(p, "queue", [])) for p in players)
        return total_players, active_players, queued_tracks

    def _lavalink_nodes(self) -> list[dict[str, Any]]:
        """Return a list of node statistics dictionaries."""
        lavalink = getattr(self.bot, "lavalink", None)
        if not lavalink:
            return []

        def _stat(source: Any, key: str, default: Any = None) -> Any:
            if source is None:
                return default
            if isinstance(source, dict):
                return source.get(key, default)
            return getattr(source, key, default)

        nodes = []
        for node in lavalink.node_manager.nodes:
            stats = node.stats
            rest = getattr(node, "rest", None)
            raw_uri = getattr(rest, "uri", None)
            endpoint = getattr(raw_uri, "geturl", None)
            endpoint_str = endpoint() if callable(endpoint) else str(raw_uri or "")
            # Derive SSL flag from URI scheme with fallback to node.ssl.
            ssl_flag = bool(getattr(node, "ssl", False))
            if endpoint_str:
                lowered = str(endpoint_str).lower()
                if lowered.startswith("https://"):
                    ssl_flag = True
                elif lowered.startswith("http://"):
                    ssl_flag = False

            cpu_stats = _stat(stats, "cpu")
            mem_stats = _stat(stats, "memory")
            nodes.append(
                {
                    "name": node.name,
                    "region": node.region,
                    "endpoint": endpoint_str or "–",
                    "ssl": ssl_flag,
                    "players": getattr(stats, "players", 0),
                    "playing": getattr(stats, "playing_players", 0),
                    "uptime_ms": _stat(stats, "uptime"),
                    "cpu_system": _stat(cpu_stats, "system_load"),
                    "cpu_lavalink": _stat(cpu_stats, "lavalink_load"),
                    "cpu_cores": _stat(cpu_stats, "cores"),
                    "memory_used": _stat(mem_stats, "used"),
                    "memory_allocated": _stat(mem_stats, "allocated"),
                    "memory_free": _stat(mem_stats, "free"),
                    "memory_reservable": _stat(mem_stats, "reservable"),
                    "frames": _stat(_stat(stats, "frame_stats"), "sent"),
                    "deficit": _stat(_stat(stats, "frame_stats"), "deficit"),
                    "nulled": _stat(_stat(stats, "frame_stats"), "nulled"),
                    "penalties": getattr(stats, "penalty_total", None),
                }
            )
        return nodes

    async def _timed_ping(self, label: str, coro: asyncio.Future, timeout: float = 1.5) -> Tuple[str, Optional[float], bool]:
        """Run a coroutine with a timeout and measure duration in ms."""
        start = time.perf_counter()
        try:
            await asyncio.wait_for(coro, timeout=timeout)
            duration = (time.perf_counter() - start) * 1000
            return label, duration, True
        except Exception:
            return label, None, False

    def _latency_snapshot(self) -> Tuple[float, float, float, list[Tuple[int, float]], Optional[float]]:
        """Return best/avg/p95, per-shard latencies (ms) and loop lag if available."""
        monitor = getattr(self.bot, "latency_monitor", None)
        if monitor:
            snap = monitor.snapshot()
            shard_pairs = sorted((sid, round(lat, 2)) for sid, lat in snap.shards.items())
            return snap.best, snap.average, snap.p95, shard_pairs, snap.loop_lag_ms

        shard_pairs = [(sid, round(lat * 1000, 2)) for sid, lat in getattr(self.bot, "latencies", [])]
        latency_values = [lat for _, lat in shard_pairs] or [round(self.bot.latency * 1000, 2)]
        gateway_best = min(latency_values)
        gateway_avg = statistics.mean(latency_values)
        gateway_p95 = sorted(latency_values)[max(0, int(0.95 * (len(latency_values) - 1)))]
        return gateway_best, gateway_avg, gateway_p95, shard_pairs, None
