"""Auto scaling service that signals orchestrators based on live load."""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Dict, Optional

import aiohttp
from discord.ext import commands

from src.configs.sections.services import ScalingConfig
from src.services.scaling.payload import ScalingNumbers


class ScalingService(ScalingNumbers):
    """Periodically evaluate shard/node demand and call an external scaler."""

    def __init__(self, bot: commands.Bot, config: ScalingConfig) -> None:
        self.bot = bot
        self.config = config
        self.enabled = config.enabled and bool(config.endpoint)
        self.logger = logging.getLogger("VectoBeat.Scaling")
        self._task: Optional[asyncio.Task[None]] = None
        self._session: Optional[aiohttp.ClientSession] = None
        self._last_signal = 0.0
        self._last_payload: Optional[Dict[str, Any]] = None
        self._last_response: Optional[str] = None

    async def start(self) -> None:
        if not self.enabled or self._task:
            return
        interval = max(30, int(self.config.interval_seconds))
        self.logger.info(
            "Auto scaling enabled (provider=%s, endpoint=%s, interval=%ss)",
            self.config.provider,
            self.config.endpoint,
            interval,
        )
        self._task = asyncio.create_task(self._loop(interval))

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        if self._session:
            await self._session.close()
            self._session = None

    # ------------------------------------------------------------------ orchestration
    async def _loop(self, interval: int) -> None:
        try:
            while True:
                await asyncio.sleep(interval)
                await self.evaluate(trigger="auto")
        except asyncio.CancelledError:
            pass

    async def evaluate(self, *, trigger: str) -> Optional[Dict[str, Any]]:
        payload = self._build_payload(trigger)
        if not payload:
            return None

        cooldown = max(60, int(self.config.cooldown_seconds))
        now = time.monotonic()
        if now - self._last_signal < cooldown and trigger == "auto":
            return payload

        await self._send(payload)
        return payload

    async def _send(self, payload: Dict[str, Any]) -> None:
        if not self.config.endpoint:
            return
        if not self._session or self._session.closed:
            timeout = aiohttp.ClientTimeout(total=6)
            self._session = aiohttp.ClientSession(timeout=timeout)
        headers = {"Content-Type": "application/json"}
        if self.config.auth_token:
            headers["Authorization"] = f"Bearer {self.config.auth_token}"
        try:
            async with self._session.post(self.config.endpoint, json=payload, headers=headers) as resp:
                text = await resp.text()
                self._last_response = f"HTTP {resp.status}: {text[:200]}"
                self._last_payload = payload
                self._last_signal = time.monotonic()
                self.logger.info("Scaling signal dispatched: %s", self._last_response)
        except aiohttp.ClientError as exc:
            self._last_response = f"error: {exc}"
            self.logger.error("Scaling signal failed: %s", exc)

    def status(self) -> Dict[str, Any]:
        return {
            "enabled": self.enabled,
            "provider": self.config.provider,
            "endpoint": self.config.endpoint,
            "last_payload": self._last_payload,
            "last_response": self._last_response,
            "last_signal_s": time.monotonic() - self._last_signal if self._last_signal else None,
        }
