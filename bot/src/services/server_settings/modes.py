"""Single settings in the form the bot needs."""

from __future__ import annotations

from typing import Dict, Optional

from src.services.server_settings.defaults import SKIP_MODES, SettingValue
from src.services.voting.rules import MINUTE, PLAN_SONG_MS, SongRules
from src.utils.part import Part
from src.utils.plan_capabilities import get_plan_capabilities, normalize_tier


class Modes(Part):
    """Single settings in the form the bot needs."""

    async def tier(self, guild_id: int) -> str:
        """Return the cached membership tier for ``guild_id``."""
        state = await self.get_settings(guild_id)
        return normalize_tier(state.tier)

    async def refresh_global_defaults(self, discord_id: Optional[str], settings: Dict[str, SettingValue]) -> None:
        """Update in-memory defaults pushed from the control panel."""
        self._global_defaults = settings or {}
        await self._persist_global_defaults()
        self.logger.info("Updated global defaults from control panel for user=%s", one_line(discord_id))

    def global_default_volume(self) -> Optional[int]:
        """Return global default volume if configured via control panel defaults."""
        value = self._global_defaults.get("defaultVolume") or self._global_defaults.get("default_volume")
        if value is None:
            return None
        if isinstance(value, (list, bool)):
            return None
        try:
            number = int(value)
            return max(0, min(200, number))
        except (ValueError, TypeError):
            return None

    async def allows_ai_recommendations(self, guild_id: int) -> bool:
        """Return True if AI recommendations are enabled for the guild."""
        state = await self.get_settings(guild_id)
        plan = get_plan_capabilities(state.tier or "free")
        if not plan.get("serverSettings", {}).get("aiRecommendations"):
            return False
        return bool(state.settings.get("aiRecommendations"))

    async def is_collaborative(self, guild_id: int) -> bool:
        """Return True if collaborative queues are enabled for ``guild_id``."""
        state = await self.get_settings(guild_id)
        value = state.settings.get("collaborativeQueue")
        return bool(value)

    async def _mode(self, guild_id: int, key: str) -> str:
        state = await self.get_settings(guild_id)
        mode = str(state.settings.get(key) or "auto")
        return mode if mode in SKIP_MODES else "auto"

    async def skip_mode(self, guild_id: int) -> str:
        """Return who may skip songs: ``auto``, ``everyone``, ``vote`` or ``dj``."""
        return await self._mode(guild_id, "skipMode")

    async def add_mode(self, guild_id: int) -> str:
        """Return who may add songs. Without a choice the older switch ``collaborativeQueue`` decides."""
        mode = await self._mode(guild_id, "addMode")
        if mode != "auto":
            return mode
        state = await self.get_settings(guild_id)
        return "everyone" if state.settings.get("collaborativeQueue", True) else "auto"

    async def sort_mode(self, guild_id: int) -> str:
        """Return who may move, remove and shuffle songs."""
        return await self._mode(guild_id, "sortMode")

    async def member_access(self, guild_id: int) -> str:
        """Return what ordinary members may do on the website: ``none``, ``look`` or ``take_part``."""
        state = await self.get_settings(guild_id)
        access = str(state.settings.get("memberAccess") or "none")
        return access if access in ("look", "take_part") else "none"

    async def song_rules(self, guild_id: int) -> SongRules:
        """Return how long songs may be and how many one person may have in the queue."""
        state = await self.get_settings(guild_id)

        def number(key: str) -> int:
            try:
                return max(0, int(state.settings.get(key) or 0))  # type: ignore[arg-type]
            except (TypeError, ValueError):
                return 0

        limits = [entry for entry in (PLAN_SONG_MS.get(normalize_tier(state.tier)), number("maxSongMinutes") * MINUTE) if entry]
        return SongRules(max_ms=min(limits, default=None), per_person=number("songsPerPerson") or None)

    async def lavalink_region(self, guild_id: int) -> str:
        """Return preferred lavalink region for guild."""
        state = await self.get_settings(guild_id)
        plan = get_plan_capabilities(state.tier or "free")
        allowed = plan.get("serverSettings", {}).get("allowedLavalinkRegions", ["auto"])
        value = str(state.settings.get("lavalinkRegion") or "auto").lower()
        return value if value in allowed else (allowed[0] if allowed else "auto")
