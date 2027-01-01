"""The single steps of a request."""

from __future__ import annotations

from typing import Any, Dict, Optional

import aiohttp

from src.utils.part import Part


class PodRequests(Part):
    """The single steps of a request."""

    async def acknowledge_request(
        self,
        guild_id: int,
        request_id: str,
        *,
        actor_id: int,
        actor_name: str,
        note: Optional[str] = None,
        assigned_to: Optional[str] = None,
        assigned_contact: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Mark ``request_id`` as acknowledged."""
        payload = {
            "action": "acknowledge",
            "guildId": str(guild_id),
            "requestId": request_id,
            "actor": actor_name,
            "actorId": str(actor_id),
            "note": note,
            "assignedTo": assigned_to,
            "assignedContact": assigned_contact,
        }
        return await self._post(payload)

    async def schedule_request(
        self,
        guild_id: int,
        request_id: str,
        *,
        actor_id: int,
        actor_name: str,
        scheduled_for: Optional[str],
        note: Optional[str],
        assigned_to: Optional[str] = None,
        assigned_contact: Optional[str] = None,
    ) -> Optional[Dict[str, Any]]:
        """Schedule a working session for ``request_id``."""
        payload = {
            "action": "schedule",
            "guildId": str(guild_id),
            "requestId": request_id,
            "actor": actor_name,
            "actorId": str(actor_id),
            "scheduledFor": scheduled_for,
            "note": note,
            "assignedTo": assigned_to,
            "assignedContact": assigned_contact,
        }
        return await self._post(payload)

    async def resolve_request(
        self,
        guild_id: int,
        request_id: str,
        *,
        actor_id: int,
        actor_name: str,
        note: Optional[str],
    ) -> Optional[Dict[str, Any]]:
        """Resolve ``request_id`` with an optional note."""
        payload = {
            "action": "resolve",
            "guildId": str(guild_id),
            "requestId": request_id,
            "actor": actor_name,
            "actorId": str(actor_id),
            "resolutionNote": note,
            "note": note,
        }
        return await self._post(payload)

    async def _post(self, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self.enabled or not self._session:
            return None
        url = f"{self.config.base_url.rstrip('/')}{self._endpoint}"
        try:
            async with self._session.post(url, json=payload, headers=self._headers()) as resp:
                if resp.status >= 400:
                    text = (await resp.text())[:200]
                    self.logger.warning(
                        "Success pod request failed (status=%s): %s",
                        resp.status,
                        text,
                    )
                    return None
                data = await resp.json()
                return data.get("request")
        except aiohttp.ClientError as exc:  # pragma: no cover - network guard
            self.logger.error("Success pod transport error: %s", exc)
            return None
