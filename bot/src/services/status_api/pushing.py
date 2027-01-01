"""Sends the status and single events to the website."""

from __future__ import annotations

import asyncio
import asyncio.subprocess
from typing import Any, Dict

from aiohttp import ClientTimeout

from src.utils.part import Part


class Pushing(Part):
    """Sends the status and single events to the website."""

    def _queue_event(self, payload: Dict[str, Any]) -> None:
        if not self._event_endpoint or not self._http_session:
            return
        try:
            self._event_queue.put_nowait(payload)
        except asyncio.QueueFull:
            self.logger.warning("Dropping bot event due to full queue.")

    async def _push_loop(self) -> None:
        await self.bot.wait_until_ready()
        while True:
            try:
                payload = self._build_payload()
                await self._publish_payload(payload)
            except asyncio.CancelledError:
                break
            except Exception as exc:
                self.logger.warning("Failed to push bot metrics: %s", exc)
            await asyncio.sleep(self._push_interval)

    async def _bootstrap_counters(self) -> None:
        """Seed counters from the control panel so they persist across bot restarts."""
        if not self._push_endpoint or not self._http_session:
            return
        try:
            async with self._http_session.get(
                self._push_endpoint.replace("/api/bot/metrics", "/api/bot/metrics"),
                headers={"Authorization": f"Bearer {self._push_token}"} if self._push_token else None,
                timeout=ClientTimeout(total=5),
            ) as resp:
                if resp.status >= 400:
                    return
                payload = await resp.json()
        except Exception:
            return

        snapshot = payload.get("snapshot") if isinstance(payload, dict) else None
        if not isinstance(snapshot, dict):
            return
        streams = snapshot.get("totalStreams")
        commands_total = snapshot.get("commandsTotal")
        incidents_total = snapshot.get("incidentsTotal")
        try:
            if isinstance(streams, (int, float)) and streams > self._streams_total:
                self._streams_total = int(streams)
            if isinstance(commands_total, (int, float)) and commands_total > self._commands_total:
                self._commands_total = int(commands_total)
            elif commands_total is None:
                legacy_commands = snapshot.get("commands24h") or snapshot.get("commands")
                if isinstance(legacy_commands, (int, float)) and legacy_commands > self._commands_total:
                    self._commands_total = int(legacy_commands)
            if isinstance(incidents_total, (int, float)) and incidents_total > self._incidents_total:
                self._incidents_total = int(incidents_total)
        except Exception:
            return

    async def _publish_payload(self, payload: Dict[str, Any]) -> None:
        if not self._push_endpoint or not self._http_session:
            return
        headers = {"Content-Type": "application/json"}
        if self._push_token:
            headers["Authorization"] = f"Bearer {self._push_token}"
        try:
            async with self._http_session.post(self._push_endpoint, json=payload, headers=headers, timeout=ClientTimeout(total=10)) as resp:
                if resp.status >= 400:
                    text = await resp.text()
                    self.logger.warning("Bot metrics push failed (%s): %s", resp.status, text[:200])
        except Exception as exc:
            self.logger.warning("Bot metrics push transport error: %s", exc)

    async def _event_loop(self) -> None:
        while True:
            try:
                event = await self._event_queue.get()
                await self._send_event(event)
            except asyncio.CancelledError:
                break
            except Exception as exc:
                self.logger.warning("Bot event push error: %s", exc)

    async def _send_event(self, event: Dict[str, Any]) -> None:
        if not self._event_endpoint or not self._http_session:
            return
        headers = {"Content-Type": "application/json"}
        if self._event_token:
            headers["Authorization"] = f"Bearer {self._event_token}"
        try:
            async with self._http_session.post(self._event_endpoint, json=event, headers=headers, timeout=ClientTimeout(total=5)) as resp:
                if resp.status >= 400:
                    text = await resp.text()
                    self.logger.warning("Bot event push failed (%s): %s", resp.status, text[:200])
        except Exception as exc:
            self.logger.warning("Bot event transport error: %s", exc)
