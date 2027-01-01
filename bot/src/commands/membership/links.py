"""Asks the website for a link to the checkout."""

from __future__ import annotations

import aiohttp
from discord.ext import commands

from src.services.server_settings_service import ServerSettingsService
from src.utils.part import Part


def _settings(bot: commands.Bot) -> ServerSettingsService:
    service = getattr(bot, "server_settings", None)
    if not service:
        raise RuntimeError("ServerSettingsService not initialised on bot.")
    return service


class CheckoutLinks(Part):
    """Asks the website for a link to the checkout."""

    async def _session(self) -> aiohttp.ClientSession:
        """Reuse a single HTTP session to avoid connection setup overhead."""
        if self._http_session is None or self._http_session.closed:
            self._http_session = aiohttp.ClientSession(timeout=self._http_timeout)
        return self._http_session

    async def _current_tier(self, guild_id: int) -> str:
        try:
            return await _settings(self.bot).tier(guild_id)
        except Exception:  # pragma: no cover - defensive fallback
            logger = getattr(self.bot, "logger", None)
            if logger:
                logger.warning("Unable to resolve tier for guild %s", guild_id)
            return "free"

    async def _create_checkout_link(
        self,
        *,
        guild_id: int,
        guild_name: str,
        tier: str,
        billing_cycle: str,
        email: str,
        requester_id: int,
        requester_name: str | None,
        lang: str,
    ) -> str | None:
        url = f"{self._api_base}/api/checkout"
        payload = {
            "tierId": tier,
            "billingCycle": billing_cycle,
            "customerEmail": email,
            "discordId": str(requester_id),
            "guildId": str(guild_id),
            "guildName": guild_name,
            "customerName": requester_name or "",
            "successPath": "/success",
            "cancelPath": "/failed",
            "locale": lang,
        }
        headers = {"Content-Type": "application/json"}

        session = await self._session()
        async with session.post(url, json=payload, headers=headers) as resp:
            data = await resp.json()
            if not resp.ok:
                raise RuntimeError(data.get("error") or f"Checkout start failed ({resp.status}).")
            return data.get("url")
