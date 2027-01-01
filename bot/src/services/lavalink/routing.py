"""Chooses the music server for a player."""

from __future__ import annotations

import asyncio

import lavalink
from aiohttp import ClientResponseError, ContentTypeError

from src.services.lavalink.player import VectoPlayer
from src.utils.part import Part


class Routing(Part):
    """Chooses the music server for a player."""

    async def route_player(self, player: VectoPlayer, region: str) -> None:
        cooldown_until = player.fetch("migration_cooldown_until")
        now = asyncio.get_running_loop().time()
        if isinstance(cooldown_until, (int, float)) and cooldown_until > now:
            remaining = cooldown_until - now
            self.logger.debug(
                "Skipping routing for guild %s; migration cooldown active for %.1fs.",
                player.guild_id,
                remaining,
            )
            return
        target = self._pick_node(region)
        if not target:
            return
        current = getattr(player.node, "name", None)
        if current == target.name:
            return
        try:
            await player.change_node(target)
            self.logger.debug(
                "Moved guild %s to Lavalink node %s (requested region=%s).",
                player.guild_id,
                target.name,
                region,
            )
            player.store("migration_cooldown_until", None)
        except (ClientResponseError, ContentTypeError) as exc:
            status = getattr(exc, "status", None)
            if status == 429 or isinstance(exc, ContentTypeError):
                retry_in = 30.0
                player.store("migration_cooldown_until", now + retry_in)
                self.logger.warning(
                    "Rate limited moving guild %s to node %s (status=%s); backing off for %.0fs.",
                    player.guild_id,
                    target.name,
                    status or "n/a",
                    retry_in,
                )
                return
            self.logger.warning(
                "Failed to move guild %s to node %s: %s", player.guild_id, target.name, exc
            )
        except Exception as exc:
            self.logger.warning(
                "Failed to move guild %s to node %s: %s", player.guild_id, target.name, exc
            )

    def _pick_node(self, region: str) -> lavalink.Node | None:
        region_key = (region or "auto").lower()
        order: list[str] = []
        if region_key != "auto":
            order.extend(self._nodes_by_region.get(region_key, []))
        order.extend(self._nodes_by_region.get("auto", []))
        for name in order:
            handle = self._node_handles.get(name)
            if handle and handle.available:
                return handle
        return None

    def priority(self, node_name: str) -> int:
        """Return the configured priority (lower is preferred)."""
        return self._node_priority.get(node_name, len(self._node_priority))
