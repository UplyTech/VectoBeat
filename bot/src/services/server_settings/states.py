"""What the service hands out."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Optional, Tuple

from src.services.server_settings.defaults import SettingValue


@dataclass
class GuildSettingsState:
    """Cached per-guild settings."""

    tier: str
    settings: Dict[str, SettingValue]
    signature: Optional[str]


@dataclass
class QueueCapacity:
    """Result detailing whether queue additions are allowed."""

    allowed: bool
    limit: int
    remaining: int
    tier: str

    def plan_label(self) -> str:
        """Return a human-readable tier label."""
        return self.tier.capitalize() or "Free"


@dataclass
class PanelParitySnapshot:
    """Mirrors how control-panel settings are applied inside the bot."""

    guild_id: int
    tier: str
    raw_queue_limit: int
    effective_queue_limit: int
    plan_queue_cap: Optional[int]
    raw_region: str
    effective_region: str
    allowed_regions: Tuple[str, ...]
    raw_automation_mode: str
    automation_mode: str
    allowed_automation_mode: str
    branding_accent: str
    prefix: str
    white_label: bool
