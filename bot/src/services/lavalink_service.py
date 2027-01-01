"""Abstractions for managing Lavalink connectivity and Discord voice sessions."""

from __future__ import annotations

import asyncio
import logging
from collections import defaultdict
from collections.abc import Sequence

import discord
import lavalink
from aiohttp import ClientConnectorError
from lavalink.errors import AuthenticationError

from src.configs.sections.services import LavalinkConfig
from src.services.lavalink.client import MusicClient
from src.services.lavalink.player import VectoPlayer
from src.services.lavalink.routing import Routing


class LavalinkManager(Routing):
    """Initialises and tears down Lavalink resources for the bot."""

    def __init__(self, bot: discord.Client, nodes: Sequence[LavalinkConfig]) -> None:
        self.bot = bot
        self.nodes: list[LavalinkConfig] = list(nodes)
        if not self.nodes:
            raise RuntimeError("At least one Lavalink node must be configured.")
        self.logger = logging.getLogger("VectoBeat.Lavalink")
        self._node_handles: dict[str, lavalink.Node] = {}
        self._nodes_by_region: dict[str, list[str]] = defaultdict(list)
        self._node_priority = {cfg.name: idx for idx, cfg in enumerate(self.nodes)}

    async def connect(self) -> None:
        if getattr(self.bot, "lavalink", None) is None:
            setattr(self.bot, "lavalink", MusicClient(self.bot.user.id))  # type: ignore[union-attr]

        client: lavalink.Client[VectoPlayer] = getattr(self.bot, "lavalink")
        tasks = [self._register_node(client, config) for config in self.nodes]
        await asyncio.gather(*tasks)

    async def _register_node(self, client: lavalink.Client[VectoPlayer], config: LavalinkConfig) -> lavalink.Node:
        existing = next((node for node in client.node_manager.nodes if node.name == config.name), None)
        if existing:
            self.logger.info("Lavalink node '%s' already registered.", existing.name)
            self._index_node(config, existing)
            return existing

        node = client.add_node(
            host=config.host,
            port=config.port,
            password=config.password,
            region=config.region,
            name=config.name,
            ssl=config.https,
            connect=False,
        )

        try:
            await node.connect(force=True)
            await asyncio.wait_for(node.get_version(), timeout=5)
        except AuthenticationError:
            self.logger.error(
                "Lavalink authentication failed for node '%s'. "
                "Verify the password in config.yml/.env matches the server configuration.",
                config.name,
            )
        except ClientConnectorError as exc:
            self.logger.error(
                "Could not reach Lavalink node '%s' at %s:%s (%s). Please ensure the server is running "
                "and accessible from this host.",
                config.name,
                config.host,
                config.port,
                exc.strerror or exc,
            )
        except asyncio.TimeoutError:
            self.logger.warning(
                "Timed out while verifying Lavalink node '%s'. Continuing but playback may fail.",
                config.name,
            )
        else:
            self.logger.info(
                "Authenticated Lavalink node %s (%s:%s, ssl=%s)",
                config.name,
                config.host,
                config.port,
                config.https,
            )
        self._index_node(config, node)
        return node

    def _index_node(self, config: LavalinkConfig, node: lavalink.Node) -> None:
        name = node.name
        self._node_handles[name] = node
        region = (config.region or "auto").lower()
        bucket = self._nodes_by_region.setdefault(region, [])
        if name not in bucket:
            bucket.append(name)
        auto_bucket = self._nodes_by_region.setdefault("auto", [])
        if name not in auto_bucket:
            auto_bucket.append(name)

    async def ensure_ready(self) -> None:
        """Ensure all configured nodes are connected and available."""
        client: lavalink.Client | None = getattr(self.bot, "lavalink", None)
        if not client:
            return

        reconnect_tasks = []
        for node in client.node_manager.nodes:
            if not node.available:
                reconnect_tasks.append(node.connect(force=True))

        if reconnect_tasks:
            await asyncio.gather(*reconnect_tasks, return_exceptions=True)

    async def close(self) -> None:
        if getattr(self.bot, "lavalink", None) is not None:
            try:
                await getattr(self.bot, "lavalink").close()
            except Exception as exc:  # pragma: no cover - defensive
                self.logger.error("Error closing Lavalink: %s", exc)
