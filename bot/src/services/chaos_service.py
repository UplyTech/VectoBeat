"""Scheduled chaos engineering drills to validate resiliency."""

from __future__ import annotations

import asyncio
import logging
import secrets
from typing import Any, Deque, Dict, List, Optional, Tuple
from collections import deque

import discord
import lavalink

from src.configs.schema import ChaosConfig
from src.utils.i18n import mark

# A text for ``t`` and the values for its placeholders.
Details = Tuple[str, Dict[str, Any]]
ScenarioResult = Tuple[str, bool, Details]


class ChaosService:
    """Run recurring chaos drills and allow manual triggering."""

    SUPPORTED_SCENARIOS = {"disconnect_voice", "disconnect_node", "inject_error"}

    def __init__(self, bot: discord.Client, config: ChaosConfig) -> None:
        self.bot = bot
        self.config = config
        self.enabled = config.enabled
        self.logger = logging.getLogger("VectoBeat.Chaos")
        self._task: Optional[asyncio.Task[None]] = None
        self.history: Deque[ScenarioResult] = deque(maxlen=20)

    async def start(self) -> None:
        if not self.config.enabled or self._task:
            return
        interval = int(self.config.interval_minutes * 60)
        self.logger.info("Chaos drills enabled (interval=%ss).", interval)
        self._task = asyncio.create_task(self._loop(interval))

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None

    # ------------------------------------------------------------------ scheduling
    async def _loop(self, interval: int) -> None:
        try:
            while True:
                await asyncio.sleep(interval)
                await self.run_random("scheduler")
        except asyncio.CancelledError:
            pass

    async def run_random(self, triggered_by: str) -> ScenarioResult:
        scenario = secrets.choice(self.config.scenarios or list(self.SUPPORTED_SCENARIOS))
        return await self.run_scenario(scenario, triggered_by=triggered_by)

    async def run_scenario(self, scenario: str, *, triggered_by: str) -> ScenarioResult:
        scenario = scenario.lower()
        if scenario not in self.SUPPORTED_SCENARIOS:
            result = (scenario, False, (mark("This drill does not exist."), {}))
            self.history.append(result)
            return result

        handlers = {
            "disconnect_voice": self._scenario_disconnect_voice,
            "disconnect_node": self._scenario_disconnect_node,
            "inject_error": self._scenario_inject_error,
        }
        handler = handlers.get(scenario)
        if not handler:
            return (scenario, False, (mark("This drill does not exist."), {}))
        try:
            message = await handler(triggered_by=triggered_by)
            result: ScenarioResult = (scenario, True, message)
        except Exception as exc:  # pragma: no cover - chaos drills should never crash the bot
            self.logger.error("Chaos scenario '%s' failed: %s", scenario, exc)
            result = (scenario, False, (mark("The drill failed: {error}"), {"error": exc}))
        self.history.append(result)
        return result

    # ------------------------------------------------------------------ scenarios
    async def _scenario_disconnect_voice(self, *, triggered_by: str) -> Details:
        if not self.bot.voice_clients:
            return mark("I am not in any voice channel, so there was nothing to disconnect."), {}
        from typing import cast
        voice_client = cast(discord.VoiceClient, secrets.choice(self.bot.voice_clients))
        channel = getattr(voice_client, "channel", None)
        await voice_client.disconnect(force=True)
        values = {"channel": channel, "server": voice_client.guild.id}
        self.logger.warning("[Chaos:%s] Disconnected from %s (guild %s)", triggered_by, channel, voice_client.guild.id)
        return mark("Left the voice channel {channel} (server {server})."), values

    async def _scenario_disconnect_node(self, *, triggered_by: str) -> Details:
        lavalink_client: Optional[lavalink.Client] = getattr(self.bot, "lavalink", None)
        if not lavalink_client or not lavalink_client.node_manager.nodes:
            return mark("There is no music server to disconnect."), {}
        node = secrets.choice(lavalink_client.node_manager.nodes)
        await node.destroy()  # type: ignore[attr-defined]
        self.logger.warning("[Chaos:%s] Force-disconnected node %s", triggered_by, node.name)
        return mark("Disconnected the music server {name}."), {"name": node.name}

    async def _scenario_inject_error(self, *, triggered_by: str) -> Details:
        self.logger.warning("[Chaos] Injected synthetic error by %s", triggered_by)
        self.bot.dispatch("chaos_error", triggered_by)
        return mark("Triggered a test error for {name}."), {"name": triggered_by}

    # ------------------------------------------------------------------ helpers
    def recent_history(self) -> List[ScenarioResult]:
        return list(self.history)
