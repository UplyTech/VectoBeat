"""Lavalink node lifecycle observers with basic failover handling."""

from __future__ import annotations

import asyncio
import logging
import time

import lavalink
from discord.ext import commands
from lavalink.events import NodeDisconnectedEvent, NodeReadyEvent

from src.events.lavalink.migrating import Migrating
from src.events.lavalink.moving import PlayerMoving

logger = logging.getLogger(__name__)

class LavalinkNodeEvents(PlayerMoving, Migrating, commands.Cog):
    """React to Lavalink node events to keep playback resilient."""

    def __init__(self, bot: commands.Bot) -> None:
        self.bot = bot
        lavalink_attr = getattr(bot, "lavalink", None)
        if lavalink_attr:
            lavalink_attr.add_event_hooks(self)

        self._rate_limit_cooldown = 30.0
        self._skip_notice_interval = 5.0
        self._last_skip_notice = {}

    # ------------------------------------------------------------------ listeners
    @lavalink.listener()
    async def on_node_ready(self, event: NodeReadyEvent) -> None:
        node = getattr(event, "node", None)
        if not node:
            logger.debug(
                "Ignoring %s without node payload.",
                event.__class__.__name__,
            )
            return
        logger.info(
            "Lavalink node '%s' ready with %s player(s).",
            node.name,
            getattr(getattr(node, "stats", None), "players", 0),
        )
        routing = getattr(self.bot, "regional_routing", None)
        if routing:
            asyncio.create_task(routing.reconcile_all())

    @lavalink.listener()
    async def on_node_disconnected(self, event: NodeDisconnectedEvent) -> None:
        node = getattr(event, "node", None)
        if not node:
            logger.debug(
                "Ignoring %s without node payload.",
                event.__class__.__name__,
            )
            return
        client = getattr(self.bot, "lavalink", None)
        attached_players = 0
        players = []
        if client:
            players = [
                player
                for player in client.player_manager.players.values()
                if getattr(player, "node", None) is node
            ]
            attached_players = len(players)

        log_fn = logger.warning if attached_players else logger.info
        log_fn(
            "Lavalink node '%s' disconnected; attempting failover (players affected: %s).",
            node.name,
            attached_players,
        )
        if players:
            actionable = [p for p in players if self._player_cooldown_remaining(p) <= 0]
            if not actionable:
                now = time.monotonic()
                last = self._last_skip_notice.get(node.name, 0)
                if now - last >= self._skip_notice_interval:
                    logger.info(
                        "All players on node '%s' are cooling down after rate limit; deferring migration.",
                        node.name,
                    )
                    self._last_skip_notice[node.name] = now
                return
        asyncio.create_task(self._migrate_players(node))
        manager = getattr(self.bot, "lavalink_manager", None)
        if manager:
            asyncio.create_task(manager.ensure_ready())
        routing = getattr(self.bot, "regional_routing", None)
        if routing:
            asyncio.create_task(routing.reconcile_all())


async def setup(bot: commands.Bot) -> None:
    await bot.add_cog(LavalinkNodeEvents(bot))
