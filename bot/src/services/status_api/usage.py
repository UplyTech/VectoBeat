"""Keeps the totals over restarts and sends them to the website."""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone

import aiofiles
from aiohttp import ClientTimeout

from src.utils.part import Part


class UsageTotals(Part):
    """Keeps the totals over restarts and sends them to the website."""

    async def _push_usage_totals(self) -> None:
        try:
            await self._send_usage_totals()
        finally:
            self._usage_sync_inflight = False
            if self._usage_sync_pending:
                self._usage_sync_pending = False
                self._trigger_usage_sync()

    async def _send_usage_totals(self) -> None:
        if not self._usage_endpoint or not self._http_session:
            await self._persist_usage()
            return
        headers = {"Content-Type": "application/json"}
        if self._usage_token:
            headers["Authorization"] = f"Bearer {self._usage_token}"
        payload = {
            "totalStreams": self._streams_total,
            "commandsTotal": self._commands_total,
            "incidentsTotal": self._incidents_total,
        }
        try:
            async with self._http_session.post(self._usage_endpoint, json=payload, headers=headers, timeout=ClientTimeout(total=5)) as resp:
                if resp.status >= 400:
                    text = await resp.text()
                    self.logger.warning("Bot usage totals push failed (%s): %s", resp.status, text[:200])
                else:
                    await self._persist_usage(force=True)
        except Exception as exc:
            self.logger.warning("Bot usage totals transport error: %s", exc)

    async def _load_usage_totals(self) -> bool:
        if not self._usage_endpoint or not self._http_session:
            return False
        headers = {"Accept": "application/json"}
        if self._usage_token:
            headers["Authorization"] = f"Bearer {self._usage_token}"
        try:
            async with self._http_session.get(self._usage_endpoint, headers=headers, timeout=ClientTimeout(total=5)) as resp:
                if resp.status >= 400:
                    text = await resp.text()
                    self.logger.debug("Failed to load usage totals (%s): %s", resp.status, text[:200])
                    return False
                payload = await resp.json()
        except Exception as exc:
            self.logger.debug("Usage totals bootstrap failed: %s", exc)
            return False

        totals = payload.get("totals") if isinstance(payload, dict) else None
        if not isinstance(totals, dict):
            totals = payload if isinstance(payload, dict) else None
        if not isinstance(totals, dict):
            return False
        streams = totals.get("totalStreams")
        commands_total = totals.get("commandsTotal")
        incidents_total = totals.get("incidentsTotal")
        try:
            if isinstance(streams, (int, float)) and streams > self._streams_total:
                self._streams_total = int(streams)
            if isinstance(commands_total, (int, float)) and commands_total > self._commands_total:
                self._commands_total = int(commands_total)
            if isinstance(incidents_total, (int, float)) and incidents_total > self._incidents_total:
                self._incidents_total = int(incidents_total)
        except Exception:
            return False
        await self._persist_usage(force=True)
        return True

    async def _restore_usage_from_disk(self) -> bool:
        path = self._usage_storage_path
        if not path:
            return False
        try:
            if not path.exists():
                return False
            async with aiofiles.open(path, "r", encoding="utf-8") as f:
                content = (await f.read()).strip()
            if not content:
                return False
            payload = json.loads(content)
        except Exception:
            return False
        updated = False
        streams = payload.get("totalStreams")
        commands_total = payload.get("commandsTotal")
        incidents_total = payload.get("incidentsTotal")
        if isinstance(streams, (int, float)) and streams > self._streams_total:
            self._streams_total = int(streams)
            updated = True
        if isinstance(commands_total, (int, float)) and commands_total > self._commands_total:
            self._commands_total = int(commands_total)
            updated = True
        if isinstance(incidents_total, (int, float)) and incidents_total > self._incidents_total:
            self._incidents_total = int(incidents_total)
            updated = True
        return updated

    async def _persist_usage(self, force: bool = False) -> None:
        path = self._usage_storage_path
        if not path:
            return
        now = time.time()
        if not force and (now - self._last_usage_persist) < 5.0:
            return
        self._last_usage_persist = now
        payload = {
            "totalStreams": int(self._streams_total),
            "commandsTotal": int(self._commands_total),
            "incidentsTotal": int(self._incidents_total),
            "updatedAt": datetime.now(timezone.utc).isoformat(),
        }
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            async with aiofiles.open(path, "w", encoding="utf-8") as f:
                await f.write(json.dumps(payload))
        except Exception as e:
            self.logger.warning("Failed to persist usage metrics: %s", e)
