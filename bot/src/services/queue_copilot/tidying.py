"""Removes doubles and far too long songs."""

from __future__ import annotations

from typing import List, Tuple

import lavalink

from src.utils.part import Part


class QueueTidying(Part):
    """Removes doubles and far too long songs."""

    def _dedupe_queue(self, player: lavalink.DefaultPlayer) -> int:
        queue = list(getattr(player, "queue", []))
        seen = set()
        deduped: List[lavalink.AudioTrack] = []
        removed = 0
        for track in queue:
            identifier = getattr(track, "identifier", None) or getattr(track, "uri", None)
            if identifier and identifier in seen:
                removed += 1
                continue
            if identifier:
                seen.add(identifier)
            deduped.append(track)
        if removed:
            player.queue.clear()
            player.queue.extend(deduped)
        return removed

    def _trim_long_tracks(self, player: lavalink.DefaultPlayer, tier: str) -> int:
        limit_ms = self.TRACK_LIMITS_MS.get(tier, None)
        if not limit_ms:
            return 0

        queue = list(getattr(player, "queue", []))
        kept: List[lavalink.AudioTrack] = []
        trimmed = 0
        for track in queue:
            duration = getattr(track, "duration", 0) or 0
            if duration and duration > limit_ms and not getattr(track, "is_stream", False):
                trimmed += 1
                continue
            kept.append(track)
        if trimmed:
            player.queue.clear()
            player.queue.extend(kept)
        return trimmed

    def _protect_premium_slots(self, player: lavalink.DefaultPlayer, tier: str) -> Tuple[int, int]:
        if tier not in self.PREMIUM_TIERS:
            return 0, 0
        queue = list(getattr(player, "queue", []))
        if not queue:
            return 0, 0

        reserved: List[lavalink.AudioTrack] = []
        spill: List[lavalink.AudioTrack] = []
        seen_requesters = set()
        moves = 0

        for idx, track in enumerate(queue):
            requester = getattr(track, "requester", None)
            key = requester if requester is not None else f"anon-{idx}"
            if len(reserved) < self.PREMIUM_SLOTS:
                if key in seen_requesters:
                    spill.append(track)
                    moves += 1
                    continue
                seen_requesters.add(key)
                reserved.append(track)
            else:
                spill.append(track)

        new_queue = reserved + spill
        if new_queue != queue:
            player.queue.clear()
            player.queue.extend(new_queue)
            moves = max(moves, 1)

        return len(reserved), moves
