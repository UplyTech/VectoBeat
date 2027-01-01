"""When and how the bot tidies up by itself."""

from __future__ import annotations

from typing import Optional, Tuple

from src.utils.part import Part
from src.utils.plan_capabilities import get_plan_capabilities


class AutomationSettings(Part):
    """When and how the bot tidies up by itself."""

    async def analytics_mode(self, guild_id: int) -> str:
        """Return the analytics mode configured for ``guild_id``."""
        state = await self.get_settings(guild_id)
        plan = get_plan_capabilities(state.tier or "free")
        allowed = plan.get("serverSettings", {}).get("maxAnalyticsMode", "basic")
        mode = str(state.settings.get("analyticsMode") or "basic").lower()
        return self._clamp_by_order(mode, allowed, ("basic", "advanced", "predictive"))

    async def automation_mode(self, guild_id: int) -> str:
        """Return the automation level configured for ``guild_id``."""
        state = await self.get_settings(guild_id)
        plan = get_plan_capabilities(state.tier or "free")
        allowed = plan.get("serverSettings", {}).get("maxAutomationLevel", "off")
        mode = str(state.settings.get("automationLevel") or "off").lower()
        return self._clamp_by_order(mode, allowed, ("off", "smart", "full"))

    async def automation_window(self, guild_id: int) -> Optional[Tuple[int, int]]:
        """Return automation window minutes (start, end) if configured."""
        state = await self.get_settings(guild_id)
        plan = get_plan_capabilities(state.tier or "free")
        if not plan.get("serverSettings", {}).get("allowAutomationWindow"):
            return None
        raw = str(state.settings.get("automationWindow") or "").strip()
        if not raw or "-" not in raw:
            return None
        start, end = raw.split("-", 1)
        try:
            start_minutes = self._parse_minutes(start)
            end_minutes = self._parse_minutes(end)
        except ValueError:
            return None
        return start_minutes, end_minutes

    @staticmethod
    def _parse_minutes(value: str) -> int:
        hours, minutes = value.split(":")
        hour_int = int(hours)
        minute_int = int(minutes)
        if not (0 <= hour_int <= 23 and 0 <= minute_int <= 59):
            raise ValueError
        return hour_int * 60 + minute_int

    async def webhook_preferences(self, guild_id: int) -> tuple[bool, set[str]]:
        """Return whether webhooks are enabled and which events are allowed."""
        state = await self.get_settings(guild_id)
        enabled = bool(state.settings.get("exportWebhooks"))
        events = state.settings.get("webhookEvents")
        if isinstance(events, list):
            allowed = {str(value).strip() for value in events if isinstance(value, str)}
        else:
            allowed = set()
        return enabled, allowed
