"""Talks to the website."""

from __future__ import annotations

from typing import Any, Dict, Optional

import aiohttp

from src.services.server_settings.defaults import DEFAULT_SERVER_SETTINGS
from src.services.server_settings.states import GuildSettingsState
from src.utils.part import Part
from src.utils.plan_capabilities import normalize_tier


class Remote(Part):
    """Talks to the website."""

    async def fetch_incident_mirror(self, guild_id: int, label: str = "staging") -> Optional[GuildSettingsState]:
        """Retrieve a mirrored settings snapshot for a guild if available."""
        if not self.enabled or not self._session:
            return None
        params = {"guildId": str(guild_id), "label": label}
        headers = {"x-discord-id": str(guild_id), **self._headers()}
        try:
            async with self._session.get(
                f"{self.config.base_url}{self._incident_endpoint}",
                params=params,
                headers=headers,
            ) as response:
                if response.status == 404:
                    return None
                if not response.ok:
                    return None
                payload = await response.json()
                mirror = payload.get("mirror")
                if not mirror:
                    return None
                settings = mirror.get("settings") or DEFAULT_SERVER_SETTINGS
                tier = normalize_tier(mirror.get("tier"))
                signature = mirror.get("id")
                return GuildSettingsState(tier=tier, settings=settings, signature=signature)
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.debug("Incident mirror fetch failed for guild %s: %s", guild_id, exc)
            return None

    # ------------------------------------------------------------------ helpers
    async def _fetch_remote(self, guild_id: int) -> GuildSettingsState:
        """Call the control-panel API for fresh settings."""
        if not self._session:
            return self._default_state()
        if not guild_id:
            # No guild to fetch for (e.g., bad event payload); avoid hitting the API with an empty guildId.
            return self._default_state()
        base = self.config.base_url.rstrip("/")
        url = f"{base}{self._endpoint}?guildId={guild_id}"
        headers = self._headers()
        try:
            async with self._session.get(url, headers=headers) as resp:
                if resp.status == 404:
                    return self._default_state()
                if resp.status >= 400:
                    body = (await resp.text())[:200]
                    self.logger.warning(
                        "Server settings fetch failed for %s (%s): %s",
                        guild_id,
                        resp.status,
                        body,
                    )
                    return self._default_state()
                payload = await resp.json()
        except aiohttp.ClientError as exc:
            self.logger.error("Server settings request failed for %s: %s", guild_id, exc)
            return self._default_state()

        raw_settings = payload.get("settings")
        if not isinstance(raw_settings, dict):
            return self._default_state()
        state = self._state_from_payload(payload)
        await self.verify_settings(guild_id, state.signature)
        return state

    def _default_state(self) -> GuildSettingsState:
        return GuildSettingsState(tier="free", settings=dict(DEFAULT_SERVER_SETTINGS), signature=None)

    def _headers(self) -> Dict[str, str]:
        headers: Dict[str, str] = {}
        if self.config.api_key:
            headers["Authorization"] = f"Bearer {self.config.api_key}"
        return headers

    async def _post_json(self, payload: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        if not self._session:
            return None
        base = self.config.base_url.rstrip("/")
        url = f"{base}{self._endpoint}"
        headers = self._headers()
        try:
            async with self._session.post(url, json=payload, headers=headers) as resp:
                if resp.status >= 400:
                    body = (await resp.text())[:200]
                    self.logger.warning(
                        "Server settings POST failed for guild %s (%s): %s",
                        payload.get("guildId"),
                        resp.status,
                        body,
                    )
                    return None
                return await resp.json()
        except aiohttp.ClientError as exc:
            self.logger.error("Server settings POST error for guild %s: %s", payload.get("guildId"), exc)
            return None

    def _state_from_payload(self, payload: Dict[str, Any]) -> GuildSettingsState:
        settings_obj = payload.get("settings") or {}
        tier = normalize_tier(payload.get("tier"))
        merged = {**DEFAULT_SERVER_SETTINGS, **settings_obj}
        signature = payload.get("signature")
        if isinstance(signature, str):
            sig_value: Optional[str] = signature
        else:
            sig_value = None
        return GuildSettingsState(tier=tier, settings=merged, signature=sig_value)
