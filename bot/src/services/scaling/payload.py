"""The numbers that scaling goes by."""

from __future__ import annotations

import math
from typing import Any, Dict, Optional

from src.utils.part import Part


class ScalingNumbers(Part):
    """The numbers that scaling goes by."""

    def _build_payload(self, trigger: str) -> Optional[Dict[str, Any]]:
        guilds = len(getattr(self.bot, "guilds", [])) or 0
        shards = max(len(getattr(self.bot, "shards", {})) or (self.bot.shard_count or 1), 1)
        lavalink_client = getattr(self.bot, "lavalink", None)
        players = 0
        active_players = 0
        if lavalink_client:
            managed = list(lavalink_client.player_manager.players.values())
            players = len(managed)
            active_players = sum(1 for p in managed if getattr(p, "is_playing", False))
        current_nodes = 0
        if lavalink_client and getattr(lavalink_client, "node_manager", None):
            nodes = getattr(lavalink_client.node_manager, "nodes", [])
            current_nodes = len(nodes)

        desired_shards = self._clamp(
            math.ceil(max(1, guilds) / max(1, self.config.target_guilds_per_shard)),
            self.config.min_shards,
            self.config.max_shards,
        )
        desired_nodes = self._clamp(
            math.ceil(max(1, active_players or players) / max(1, self.config.target_players_per_node)),
            self.config.min_lavalink_nodes,
            self.config.max_lavalink_nodes,
        )

        delta_shards = desired_shards - shards
        delta_nodes = desired_nodes - current_nodes
        if delta_shards == 0 and (delta_nodes == 0 or current_nodes == 0):
            return None

        payload: Dict[str, Any] = {
            "trigger": trigger,
            "provider": self.config.provider,
            "metrics": {
                "guilds": guilds,
                "current_shards": shards,
                "players": players,
                "active_players": active_players,
                "current_lavalink_nodes": current_nodes,
            },
            "desired": {
                "shards": desired_shards,
                "lavalink_nodes": desired_nodes,
            },
        }
        return payload

    # ------------------------------------------------------------------ helpers
    @staticmethod
    def _clamp(value: int, minimum: int, maximum: int) -> int:
        return max(minimum, min(maximum, value))
