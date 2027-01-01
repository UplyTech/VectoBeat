"""Compares the limits of bot and website."""

from __future__ import annotations

from typing import Optional

from src.services.server_settings.defaults import accent_of
from src.services.server_settings.states import PanelParitySnapshot
from src.utils.embeds import is_on
from src.utils.part import Part
from src.utils.plan_capabilities import get_plan_capabilities


class Parity(Part):
    """Compares the limits of bot and website."""

    async def parity_snapshot(self, guild_id: int) -> PanelParitySnapshot:
        """Return how a guild's control-panel settings map to bot behaviour."""
        state = await self.get_settings(guild_id)
        tier = state.tier or "free"
        plan = get_plan_capabilities(tier)
        plan_settings = plan.get("serverSettings", {}) or {}
        allowed_regions_raw = plan_settings.get("allowedLavalinkRegions") or ["auto"]
        allowed_regions = tuple(str(value).lower() for value in allowed_regions_raw)
        plan_queue_cap = self._plan_queue_cap(tier)

        raw_queue = self._coerce_queue_limit(state.settings.get("queueLimit"))
        effective_queue = min(raw_queue, plan_queue_cap) if plan_queue_cap is not None else raw_queue

        raw_region = str(state.settings.get("lavalinkRegion") or "auto").lower()
        effective_region = raw_region if raw_region in allowed_regions else (allowed_regions[0] if allowed_regions else "auto")

        raw_automation = str(state.settings.get("automationLevel") or "off").lower()
        allowed_automation = str(plan_settings.get("maxAutomationLevel") or "off").lower()
        automation_mode = self._clamp_by_order(raw_automation, allowed_automation, ("off", "smart", "full"))

        branding_accent = accent_of(state.settings)
        prefix = self._prefix(state)
        white_label = is_on(state.settings.get("whiteLabelBranding"))

        return PanelParitySnapshot(
            guild_id=guild_id,
            tier=tier,
            raw_queue_limit=raw_queue,
            effective_queue_limit=effective_queue,
            plan_queue_cap=plan_queue_cap,
            raw_region=raw_region,
            effective_region=effective_region,
            allowed_regions=allowed_regions,
            raw_automation_mode=raw_automation,
            automation_mode=automation_mode,
            allowed_automation_mode=allowed_automation,
            branding_accent=branding_accent,
            prefix=prefix,
            white_label=white_label,
        )

    async def verify_settings(self, guild_id: int, signature: Optional[str] = None) -> None:
        """Notify the API which signature we're currently applying."""
        if not self.enabled or not self._session:
            return
        if signature is None:
            cached = self._cache.get(guild_id)
            signature = cached[0].signature if cached else None
        if not signature:
            return
        payload = {"guildId": str(guild_id), "signature": signature}
        response = await self._post_json(payload)
        if not response:
            return
        matches = bool(response.get("matches"))
        if not matches:
            expected = response.get("signature")
            self.logger.warning(
                "Server settings drift detected for guild %s (local=%s remote=%s).",
                guild_id,
                signature,
                expected,
            )
