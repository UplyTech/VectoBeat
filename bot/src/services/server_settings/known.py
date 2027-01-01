"""Answers without asking the website, for places that cannot wait."""

from __future__ import annotations

import time
from typing import Dict, Optional, Union

from src.services.server_settings.defaults import accent_of
from src.services.server_settings.states import GuildSettingsState
from src.utils.embeds import is_on
from src.utils.part import Part
from src.utils.plan_capabilities import normalize_tier


class Known(Part):
    """Answers without asking the website, for places that cannot wait."""

    async def command_prefix(self, guild_id: int) -> Optional[str]:
        """Return the prefix for commands as a chat message, or None if the server has switched them off."""
        state = await self.get_settings(guild_id)
        return None if state.settings.get("prefixEnabled") is False else self._prefix(state)

    def _prefix(self, state: GuildSettingsState) -> str:
        """Return the prefix of a server. An own one comes with the Starter plan."""
        if normalize_tier(state.tier) == "free":
            return self.default_prefix
        return str(state.settings.get("customPrefix") or "").strip() or self.default_prefix

    def cached_state(self, guild_id: Optional[int]) -> GuildSettingsState:
        """Return cached settings for ``guild_id`` without triggering a fetch."""
        if not guild_id:
            return self._default_state()
        cached = self._cache.get(guild_id)
        if cached and cached[1] > time.monotonic():
            return cached[0]
        return self._default_state()

    def known_tier(self, guild_id: int) -> Optional[str]:
        """Return the plan as last heard, without waiting for it. None if nothing is known yet."""
        cached = self._cache.get(guild_id)
        return normalize_tier(cached[0].tier) if cached else None

    def branding_snapshot(self, guild_id: Optional[Union[int, str]]) -> Dict[str, str]:
        """Return accent color and prefix data for embeds."""
        resolved: Optional[int]
        try:
            resolved = int(guild_id) if guild_id is not None else None
        except (TypeError, ValueError):
            resolved = None
        state = self.cached_state(resolved)
        accent = accent_of(state.settings)
        prefix = self._prefix(state)
        white_label_bool = is_on(state.settings.get("whiteLabelBranding"))
        white_label = "true" if white_label_bool else "false"
        custom_domain = str(state.settings.get("customDomain") or "")
        asset_pack = str(state.settings.get("assetPackUrl") or "")
        mail_from = str(state.settings.get("mailFromAddress") or "")
        return {
            "accent": accent,
            "prefix": prefix,
            "white_label": white_label,
            "custom_domain": custom_domain,
            "asset_pack": asset_pack,
            "mail_from": mail_from,
            "embed_logo": str(state.settings.get("embedLogoUrl") or ""),
            "embed_cta_label": str(state.settings.get("embedCtaLabel") or ""),
            "embed_cta_url": str(state.settings.get("embedCtaUrl") or ""),
            "embed_accent": str(state.settings.get("embedAccentColor") or ""),
        }
