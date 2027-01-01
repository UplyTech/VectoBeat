"""Restarts a shard that no longer answers."""

from __future__ import annotations

import inspect

from discord.gateway import DiscordWebSocket

from src.utils.part import Part


class ShardLaunching(Part):
    """Restarts a shard that no longer answers."""

    async def _restart_shard(self, shard_id: int, *, reason: str) -> None:
        shard = getattr(self.bot, "shards", {}).get(shard_id)
        parent = getattr(shard, "_parent", None) if shard else None
        ws = getattr(parent, "ws", None) if parent else None
        if not ws:
            await self._launch_shard(shard_id, reason)
            return

        self.logger.warning("Forcing shard %s reconnect due to %s.", shard_id, reason)
        close = getattr(ws, "close", None)
        if not close:
            self.logger.error("Shard %s websocket lacks close() coroutine.", shard_id)
            return
        try:
            result = close(code=1011)
            if inspect.isawaitable(result):
                await result
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.error("Error closing shard %s websocket: %s", shard_id, exc)

    async def _launch_shard(self, shard_id: int, reason: str) -> None:
        launcher = getattr(self.bot, "launch_shard", None)
        if not launcher:
            self.logger.warning(
                "Shard %s missing websocket and AutoShardedClient.launch_shard is unavailable (%s).",
                shard_id,
                reason,
            )
            return

        gateway = self._pick_gateway()
        self.logger.info("Shard %s missing websocket; relaunching (%s).", shard_id, reason)
        try:
            await launcher(gateway, shard_id)
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.error("Failed to relaunch shard %s: %s", shard_id, exc)

    def _pick_gateway(self) -> str:
        shards = getattr(self.bot, "shards", {})
        for shard in shards.values():
            parent = getattr(shard, "_parent", None)
            ws = getattr(parent, "ws", None) if parent else None
            gateway = getattr(ws, "gateway", None)
            if gateway:
                return str(gateway)
        return str(DiscordWebSocket.DEFAULT_GATEWAY)
