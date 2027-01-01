"""HTTP client for coordinating success pod workflow with the control panel."""

from __future__ import annotations

import logging
from typing import Any, Dict, List, Optional

import aiohttp

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.success_pod.requests import PodRequests


class SuccessPodService(PodRequests):
    """Expose helper methods for fetching/updating success pod requests."""

    def __init__(self, config: ControlPanelAPIConfig) -> None:
        self.config = config
        self.enabled = bool(config.enabled and config.base_url)
        self.logger = logging.getLogger("VectoBeat.SuccessPod")
        self._session: Optional[aiohttp.ClientSession] = None
        self._endpoint = "/api/bot/success-pod"

    async def start(self) -> None:
        """Warm up the HTTP session if integration is enabled."""
        if not self.enabled or self._session:
            return
        timeout = aiohttp.ClientTimeout(total=max(3, self.config.timeout_seconds))
        self._session = aiohttp.ClientSession(timeout=timeout)
        self.logger.info("Success pod integration enabled.")

    async def close(self) -> None:
        """Dispose of the HTTP session."""
        if self._session:
            await self._session.close()
            self._session = None

    def _headers(self) -> Dict[str, str]:
        headers = {"Content-Type": "application/json"}
        if self.config.api_key:
            headers["Authorization"] = f"Bearer {self.config.api_key}"
        return headers

    async def fetch_requests(self, guild_id: int, limit: int = 5) -> List[Dict[str, Any]]:
        """Return the most recent success pod requests for ``guild_id``."""
        if not self.enabled or not self._session:
            return []
        url = f"{self.config.base_url.rstrip('/')}{self._endpoint}"
        params = {"guildId": str(guild_id), "limit": str(max(1, min(limit, 15)))}
        try:
            async with self._session.get(url, params=params, headers=self._headers()) as resp:
                if resp.status >= 400:
                    text = (await resp.text())[:200]
                    self.logger.warning("Success pod fetch failed (%s): %s", resp.status, text)
                    return []
                payload = await resp.json()
                return list(payload.get("requests") or [])
        except aiohttp.ClientError as exc:  # pragma: no cover - network guard
            self.logger.error("Success pod fetch transport error: %s", exc)
            return []

    async def create_request(
        self,
        guild_id: int,
        *,
        guild_name: Optional[str],
        contact: Optional[str],
        summary: str,
        actor_id: Optional[int],
        actor_name: Optional[str],
    ) -> Optional[Dict[str, Any]]:
        """Submit a new success pod request for ``guild_id``."""
        payload = {
            "action": "create",
            "guildId": str(guild_id),
            "guildName": guild_name,
            "contact": contact,
            "summary": summary,
            "createdBy": str(actor_id) if actor_id else None,
            "source": "bot command",
        }
        if actor_name:
            payload["createdBy"] = payload.get("createdBy") or actor_name
        return await self._post(payload)
