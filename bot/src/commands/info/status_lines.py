"""Single lines of the command /status."""

from __future__ import annotations

import asyncio
from typing import Any, Dict, List

from src.utils.i18n import t
from src.utils.part import Part


class StatusLines(Part):
    """Single lines of the command /status."""

    async def _storage_lines(self, lang: str) -> List[str]:
        """Ask the storages how fast they answer."""
        playlist_service = getattr(self.bot, "playlist_service", None)
        autoplay_service = getattr(self.bot, "autoplay_service", None)
        backends: list[str] = []
        backend_tasks = []
        if playlist_service and hasattr(playlist_service, "ping"):
            backend_tasks.append(asyncio.create_task(self._timed_ping(t("Playlists", lang), playlist_service.ping())))
        if autoplay_service and hasattr(autoplay_service, "ping"):
            backend_tasks.append(asyncio.create_task(self._timed_ping(t("Autoplay", lang), autoplay_service.ping())))
        if backend_tasks:
            done, pending = await asyncio.wait(backend_tasks, timeout=0.75)
            for task in pending:
                task.cancel()
            for task in done:
                try:
                    label, duration, ok = task.result()
                except Exception:
                    continue
                if ok and duration is not None:
                    backends.append(f"✅ {label} `{duration:.1f} ms`")
                else:
                    backends.append(f"⚠️ {label}: {t('no answer', lang)}")
        return backends

    def _node_line(self, node: Dict[str, Any], lang: str) -> str:
        """Describe one music server."""
        cpu_sys = node.get("cpu_system") or 0.0
        cpu_ll = node.get("cpu_lavalink") or 0.0
        mem_used = node.get("memory_used")
        mem_alloc = node.get("memory_allocated")
        playing = node.get("playing") or 0
        players_count = node.get("players") or 0
        active = t("{playing} of {total} players active", lang, playing=playing, total=players_count)
        memory = t(
            "Memory: {used} of {total}",
            lang,
            used=self._format_bytes(mem_used),
            total=self._format_bytes(mem_alloc),
        )
        return (
            f"{node['name']} (`{node['region']}`) — {active} | "
            f"CPU: {cpu_ll*100:.1f}% Lavalink / {cpu_sys*100:.1f}% System | {memory}"
        )
