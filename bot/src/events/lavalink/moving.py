"""Moves players to another music server."""

from __future__ import annotations

import logging
import time
from typing import List, Optional

import discord
import lavalink

from src.services import seats
from src.services.lavalink.client import LavalinkVoiceClient
from src.utils.part import Part

logger = logging.getLogger(__name__)


class PlayerMoving(Part):
    """Moves players to another music server."""

    # ------------------------------------------------------------------ helpers
    def _available_nodes(self, *, exclude: Optional[lavalink.Node] = None) -> List[lavalink.Node]:
        """Return a list of available (connected) Lavalink nodes."""
        client = getattr(self.bot, "lavalink", None)
        if not client:
            return []
        manager = getattr(self.bot, "lavalink_manager", None)
        nodes = [
            node
            for node in client.node_manager.nodes
            if node.available and node is not exclude
        ]
        if manager and hasattr(manager, "priority"):
            nodes.sort(key=lambda n: (manager.priority(getattr(n, "name", "")), self._node_load(n)))
        else:
            nodes.sort(key=self._node_load)
        return nodes

    @staticmethod
    def _node_load(node: lavalink.Node) -> float:
        stats = getattr(node, "stats", None)
        if not stats:
            return 0.0
        playing = getattr(stats, "playing_players", None)
        if playing is not None:
            return float(playing)
        players = getattr(stats, "players", 0)
        return float(players)

    async def _ensure_voice_connected(self, player: lavalink.DefaultPlayer) -> None:
        """Reconnect to the original voice channel if Discord dropped the session."""
        guild = self.bot.get_guild(player.guild_id)
        channel_id = getattr(player, "channel_id", None)
        if not guild or not channel_id:
            return

        guild = seats.here(guild)
        voice_client = guild.voice_client
        if voice_client and getattr(voice_client, "channel", None):
            connected_id = getattr(getattr(voice_client, "channel", None), "id", None)
            if connected_id == channel_id and getattr(voice_client, "is_connected", lambda: False)():
                return

        channel = guild.get_channel(channel_id)
        if isinstance(channel, discord.VoiceChannel):
            try:
                await channel.connect(cls=LavalinkVoiceClient)  # type: ignore[arg-type]
                logger.info("Rejoined voice channel %s after node failover.", channel.id)
            except Exception as exc:  # pragma: no cover - network/Discord behaviour
                logger.warning("Failed to rejoin voice channel %s: %s", channel_id, exc)

    async def _pick_target_node(
        self, failed_node: lavalink.Node, player: lavalink.DefaultPlayer, candidates: List[lavalink.Node]
    ) -> Optional[lavalink.Node]:
        """Choose the best replacement node, preferring the guild's region when available."""
        manager = getattr(self.bot, "lavalink_manager", None)
        settings = getattr(self.bot, "server_settings", None)
        desired_region = None
        if settings:
            try:
                desired_region = await settings.lavalink_region(player.guild_id)
            except Exception as exc:  # pragma: no cover - defensive
                logger.debug("Failed to resolve lavalink region for guild %s: %s", player.guild_id, exc)

        if manager and desired_region:
            candidate = manager._pick_node(desired_region)  # type: ignore[attr-defined]
            if candidate and candidate.available and candidate is not failed_node:
                return candidate

        for node in candidates:
            if node is not failed_node and node.available:
                return node
        return None

    @staticmethod
    def _player_cooldown_remaining(player: lavalink.DefaultPlayer) -> float:
        cooldown_until = player.fetch("migration_cooldown_until")
        now = time.monotonic()
        if isinstance(cooldown_until, (int, float)) and cooldown_until > now:
            return cooldown_until - now
        return 0.0
