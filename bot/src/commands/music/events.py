"""Tells the control panel and the statistics what happens in the queue."""

from __future__ import annotations

from typing import Any, Dict, Optional

import discord
import lavalink

from src.utils.part import Part


class QueueEvents(Part):
    """Tells the control panel and the statistics what happens in the queue."""

    async def _publish_queue_state(
        self,
        player: Optional[lavalink.DefaultPlayer],
        reason: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        service = self._queue_sync_service()
        if service and player:
            await service.publish_state(player.guild_id, player, reason, metadata=metadata)

    def _track_payload(self, track: Optional[lavalink.AudioTrack]) -> Optional[Dict[str, Any]]:
        if not track:
            return None
        return {
            "title": track.title,
            "author": track.author,
            "identifier": getattr(track, "identifier", None),
            "uri": getattr(track, "uri", None),
            "duration": getattr(track, "duration", None),
            "requester": getattr(track, "requester", None),
        }

    async def _emit_queue_event(
        self,
        inter: discord.Interaction,
        *,
        event: str,
        track: Optional[lavalink.AudioTrack],
    ) -> None:
        service = self._telemetry()
        if not service or not inter.guild:
            return
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        payload = {
            "track": self._track_payload(track),
            "actor_id": inter.user.id if inter.user else None,
        }
        if player:
            payload.update(self._queue_metrics(player))
        await service.emit(
            event=event,
            guild_id=inter.guild.id,
            shard_id=inter.guild.shard_id if inter.guild else None,
            payload=payload,
        )

    @staticmethod
    def _queue_metrics(player: Optional[lavalink.DefaultPlayer]) -> Dict[str, int]:
        if not player:
            return {}
        queue = list(getattr(player, "queue", []))
        queue_length = len(queue)
        queue_duration = sum(max(0, int(getattr(track, "duration", 0) or 0)) for track in queue)
        return {"queue_length": queue_length, "queue_duration_ms": queue_duration}
