"""Notes commands, incidents and listeners as they happen."""

from __future__ import annotations

import asyncio
import asyncio.subprocess
import time
from typing import Any, Dict, Optional, Tuple

from src.utils.part import Part


class Recording(Part):
    """Notes commands, incidents and listeners as they happen."""

    def record_command(self, *, success: bool) -> None:
        if not self.enabled:
            return
        now = time.time()
        self._command_events.append(now)
        self._commands_total += 1
        self._prune_events(now)
        if not success:
            self.record_incident(reason="command_error", timestamp=now, persist=False)
        self._trigger_usage_sync()

    def record_command_event(
        self,
        *,
        name: Optional[str],
        success: bool,
        guild_id: Optional[int],
        shard_id: Optional[int],
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        self.record_command(success=success)
        self._queue_event(
            {
                "type": "command",
                "name": name,
                "success": success,
                "guildId": str(guild_id) if guild_id else None,
                "shardId": shard_id,
                "metadata": metadata,
                "ts": int(time.time()),
            }
        )

    def record_incident(
        self, *, reason: Optional[str] = None, timestamp: Optional[float] = None, persist: bool = True
    ) -> None:
        if not self.enabled:
            return
        now = timestamp or time.time()
        self._incident_events.append(now)
        self._incidents_total += 1
        self._prune_events(now)
        if persist:
            self._trigger_usage_sync()
        self._queue_event(
            {
                "type": "incident",
                "reason": reason,
                "ts": int(now),
            }
        )

    def record_stream_event(
        self,
        *,
        guild_id: int,
        track: Optional[Dict[str, Any]] = None,
    ) -> None:
        self._streams_total += 1
        self._trigger_usage_sync()
        self._queue_event(
            {
                "type": "stream",
                "guildId": str(guild_id),
                "track": track,
                "ts": int(time.time()),
            }
        )

    def _prune_events(self, now: Optional[float] = None) -> None:
        if not self._command_events and not self._incident_events and not self._listener_events:
            return
        cutoff = (now or time.time()) - 86_400
        while self._command_events and self._command_events[0] < cutoff:
            self._command_events.popleft()
        while self._incident_events and self._incident_events[0] < cutoff:
            self._incident_events.popleft()
        while self._listener_events and self._listener_events[0][0] < cutoff:
            self._listener_events.popleft()

    def _trigger_usage_sync(self) -> None:
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            return
        if not self._usage_endpoint or not self._http_session:
            loop.create_task(self._persist_usage())
            return
        if self._usage_sync_inflight:
            self._usage_sync_pending = True
            return
        self._usage_sync_inflight = True
        self._usage_sync_task = loop.create_task(self._push_usage_totals())

    def _record_listener_sample(self, count: int) -> None:
        now = time.time()
        self._listener_events.append((now, max(0, int(count))))
        self._prune_events(now)

    def _listener_window(self) -> Tuple[int, int]:
        if not self._listener_events:
            return 0, 0
        peak = max(count for _, count in self._listener_events)
        total = sum(count for _, count in self._listener_events)
        return peak, total
