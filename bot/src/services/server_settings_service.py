"""Client for synchronising control-panel server settings into the bot."""

from __future__ import annotations

import asyncio
import json
import logging
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Set, Tuple, Union, TYPE_CHECKING

import aiofiles
import aiohttp

from src.configs.schema import ControlPanelAPIConfig
from src.services.bot_options import BOT_DEFAULTS
from src.services.song_filter import check
from src.services.song_rules import MINUTE, PLAN_SONG_MS, SongRules
from src.utils.embeds import is_on
from src.utils.plan_capabilities import get_plan_capabilities, normalize_tier
from src.utils.tracks import source_name

if TYPE_CHECKING:
    import lavalink

SettingValue = Union[str, int, bool, List[str], None]

# The orange of VectoBeat. Until it became the standard, every server got a pink that nobody had chosen.
BRAND_COLOR = "#FF8A1E"
OLD_STANDARD_COLOR = "#FF4D6D"


def accent_of(settings: Dict[str, Any]) -> str:
    """Return the colour of a server. The old standard counts as none."""
    chosen = str(settings.get("brandingAccentColor") or "").strip()
    return BRAND_COLOR if not chosen or chosen.upper() == OLD_STANDARD_COLOR else chosen


DEFAULT_SERVER_SETTINGS: Dict[str, SettingValue] = {
    "multiSourceStreaming": False,
    "sourceAccessLevel": "core",
    "playbackQuality": "standard",
    "autoCrossfade": False,
    "lavalinkRegion": "auto",
    "queueLimit": 100,
    "collaborativeQueue": True,
    "skipMode": "auto",
    "addMode": "auto",
    "sortMode": "auto",
    "maxSongMinutes": 0,
    "songsPerPerson": 0,
    "memberAccess": "none",
    "playlistSync": False,
    "analyticsMode": "basic",
    "aiRecommendations": False,
    "exportWebhooks": False,
    "automationLevel": "off",
    "automationWindow": "",
    "webhookEvents": [],
    "moderatorAlerts": True,
    "incidentEscalation": False,
    "priorityCare": False,
    "whiteLabelBranding": False,
    "compliancePack": False,
    "prefixEnabled": True,
    "customPrefix": "!",
    "brandingAccentColor": BRAND_COLOR,
    "apiTokens": [],
    "customDomain": "",
    "customDomainStatus": "unconfigured",
    "customDomainDnsRecord": "",
    "customDomainVerifiedAt": None,
    "customDomainTlsStatus": "pending",
    "assetPackUrl": "",
    "mailFromAddress": "",
    **BOT_DEFAULTS,
}

# "auto" keeps the rule from before the setting: DJ roles decide, and without one everyone may skip.
SKIP_MODES = ("auto", "everyone", "vote", "dj")

SOURCE_ACCESS_POLICIES: Dict[str, Optional[Set[str]]] = {
    "core": {
        "youtube",
        "youtubemusic",
        "soundcloud",
        "spotify",
        "deezer",
    },
    "extended": {
        "youtube",
        "youtubemusic",
        "soundcloud",
        "spotify",
        "deezer",
        "bandcamp",
        "applemusic",
        "vimeo",
        "mixcloud",
        "twitch",
        "amazonmusic",
        "tidal",
        "napster",
        "beatport",
        "audius",
    },
    "unlimited": None,
}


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


class ServerSettingsService:
    """Fetch and cache server configuration exposed via the control panel."""

    def __init__(self, config: ControlPanelAPIConfig, default_prefix: str = "!") -> None:
        self.config = config
        self.enabled = bool(config.enabled and config.base_url)
        self.logger = logging.getLogger("VectoBeat.ServerSettings")
        self._session: Optional[aiohttp.ClientSession] = None
        self._cache: Dict[int, tuple[GuildSettingsState, float]] = {}
        self._locks: Dict[int, asyncio.Lock] = {}
        self._endpoint = "/api/bot/server-settings"
        self.default_prefix = default_prefix or "!"
        self._global_defaults: Dict[str, SettingValue] = {}
        self._defaults_path = Path("data/bot_defaults.json")
        self._restore_global_defaults()
        self._incident_endpoint = "/api/bot/incident-mirror"

    async def start(self) -> None:
        """Initialise the HTTP session."""
        if not self.enabled or self._session:
            return
        timeout = aiohttp.ClientTimeout(total=max(3, self.config.timeout_seconds))
        self._session = aiohttp.ClientSession(timeout=timeout)
        self.logger.info(
            "Control panel settings enabled (cache=%ss).",
            max(5, self.config.cache_ttl_seconds),
        )

    async def close(self) -> None:
        """Dispose of the HTTP session and cache."""
        if self._session:
            await self._session.close()
            self._session = None
        self._cache.clear()
        self._locks.clear()
        self._global_defaults.clear()

    async def invalidate_all(self) -> None:
        """Drop all cached guild settings and global defaults."""
        self._cache.clear()
        self._global_defaults.clear()
        await self._persist_global_defaults()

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

    async def get_settings(self, guild_id: int) -> GuildSettingsState:
        """Return cached settings for ``guild_id``."""
        if not guild_id:
            return self._default_state()
        if not self.enabled or not self._session:
            return self._default_state()

        now = time.monotonic()
        cached = self._cache.get(guild_id)
        if cached and cached[1] > now:
            return cached[0]

        lock = self._locks.setdefault(guild_id, asyncio.Lock())
        async with lock:
            cached = self._cache.get(guild_id)
            if cached and cached[1] > time.monotonic():
                return cached[0]
            mirror = await self.fetch_incident_mirror(guild_id)
            if mirror:
                state = mirror
            else:
                state = await self._fetch_remote(guild_id)
            ttl = max(5, self.config.cache_ttl_seconds)
            self._cache[guild_id] = (state, time.monotonic() + ttl)
            return state

    async def tier(self, guild_id: int) -> str:
        """Return the cached membership tier for ``guild_id``."""
        state = await self.get_settings(guild_id)
        return normalize_tier(state.tier)

    async def refresh_global_defaults(self, discord_id: Optional[str], settings: Dict[str, SettingValue]) -> None:
        """Update in-memory defaults pushed from the control panel."""
        self._global_defaults = settings or {}
        await self._persist_global_defaults()
        self.logger.info("Updated global defaults from control panel for user=%s", discord_id)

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

    async def lavalink_region(self, guild_id: int) -> str:
        """Return preferred lavalink region for guild."""
        state = await self.get_settings(guild_id)
        plan = get_plan_capabilities(state.tier or "free")
        allowed = plan.get("serverSettings", {}).get("allowedLavalinkRegions", ["auto"])
        value = str(state.settings.get("lavalinkRegion") or "auto").lower()
        return value if value in allowed else (allowed[0] if allowed else "auto")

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

    async def check_queue_capacity(
        self,
        guild_id: int,
        *,
        existing_tracks: int,
        tracks_to_add: int,
    ) -> QueueCapacity:
        """Verify whether ``tracks_to_add`` may be enqueued."""
        state = await self.get_settings(guild_id)
        limit = self._coerce_queue_limit(state.settings.get("queueLimit"))
        plan_cap = self._plan_queue_cap(state.tier or "free")
        if plan_cap is not None and limit > plan_cap:
            self.logger.debug(
                "Queue limit %s exceeds plan cap %s for guild %s; enforcing plan cap.",
                limit,
                plan_cap,
                guild_id,
            )
            limit = plan_cap
        existing = max(0, int(existing_tracks))
        to_add = max(0, int(tracks_to_add))
        remaining = max(0, limit - existing)
        allowed = to_add <= remaining
        return QueueCapacity(
            allowed=allowed,
            limit=limit,
            remaining=remaining,
            tier=state.tier or "free",
        )

    async def source_policy(self, guild_id: int) -> Tuple[str, Optional[Set[str]]]:
        state = await self.get_settings(guild_id)
        base_level = str(state.settings.get("sourceAccessLevel", "core")).lower()
        multi_source_enabled = bool(state.settings.get("multiSourceStreaming"))
        level = base_level if multi_source_enabled else "core"
        allowed = SOURCE_ACCESS_POLICIES.get(level)
        if allowed is None:
            return level, None
        return level, set(allowed)

    async def filter_tracks_for_guild(self, guild_id: int, tracks: Iterable["lavalink.AudioTrack"]) -> Tuple[List["lavalink.AudioTrack"], Optional[Set[str]], str]:
        state = await self.get_settings(guild_id)
        snapshot = (await check(state.settings, tracks)).tracks
        level, allowed = await self.source_policy(guild_id)
        if state.settings.get("streamerMode") is True:  # has a stricter list of its own
            allowed = None
        if not allowed:
            return snapshot, None, level
        filtered = [track for track in snapshot if source_name(track) in allowed]
        return filtered, allowed, level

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

    @staticmethod
    def _clamp_by_order(value: str, allowed: str, order: Tuple[str, ...]) -> str:
        """Clamp an ordered string value to the allowed maximum."""
        try:
            value_index = order.index(value)
        except ValueError:
            value_index = -1
        try:
            allowed_index = order.index(allowed)
        except ValueError:
            allowed_index = -1
        if value_index == -1 or allowed_index == -1:
            return allowed
        return value if value_index <= allowed_index else allowed

    async def update_settings(self, guild_id: int, updates: Dict[str, SettingValue]) -> Optional[GuildSettingsState]:
        """Persist updates via the control-panel API and refresh the cache."""
        if not self.enabled or not self._session or not updates:
            return None
        payload = {"guildId": str(guild_id), "settings": updates}
        response = await self._post_json(payload)
        if not response:
            return None
        state = self._state_from_payload(response)
        ttl = max(5, self.config.cache_ttl_seconds)
        self._cache[guild_id] = (state, time.monotonic() + ttl)
        await self.verify_settings(guild_id, state.signature)
        return state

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

    def invalidate(self, guild_id: Union[int, str]) -> None:
        """Evict cached settings for ``guild_id`` to force a refresh on next access."""
        try:
            resolved = int(guild_id)
        except (TypeError, ValueError):
            return
        if resolved in self._cache:
            self._cache.pop(resolved, None)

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
        tier = normalize_tier(payload.get("tier"))
        if not isinstance(raw_settings, dict):
            return self._default_state()
        state = self._state_from_payload(payload)
        await self.verify_settings(guild_id, state.signature)
        return state

    def _default_state(self) -> GuildSettingsState:
        return GuildSettingsState(tier="free", settings=dict(DEFAULT_SERVER_SETTINGS), signature=None)

    @staticmethod
    def _coerce_queue_limit(value: Any) -> int:
        try:
            limit = int(value)
        except (TypeError, ValueError):
            limit_val = DEFAULT_SERVER_SETTINGS["queueLimit"]
            limit = int(limit_val) if isinstance(limit_val, (int, float, str)) else 500
        return max(1, limit)

    def _plan_queue_cap(self, tier: str) -> Optional[int]:
        plan = get_plan_capabilities(tier or "free")
        raw_value = plan.get("limits", {}).get("queue")
        if isinstance(raw_value, int):
            return max(1, int(raw_value))
        return None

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

    # ------------------------------------------------------------------ global default persistence helpers
    def _restore_global_defaults(self) -> None:
        """Load last-applied global defaults from disk so they survive restarts."""
        try:
            if self._defaults_path.exists():
                raw = json.loads(self._defaults_path.read_text("utf-8"))
                if isinstance(raw, dict):
                    self._global_defaults = raw
                    self.logger.info("Restored %s global bot defaults from disk.", len(raw))
        except Exception as exc:  # pragma: no cover - defensive
            self.logger.warning("Failed to restore global defaults: %s", exc)

    async def _persist_global_defaults(self) -> None:
        """Persist global defaults to disk for reuse after bot restarts."""
        try:
            if not self._defaults_path.parent.exists():
                self._defaults_path.parent.mkdir(parents=True, exist_ok=True)
            async with aiofiles.open(self._defaults_path, "w", encoding="utf-8") as f:
                await f.write(json.dumps(self._global_defaults, indent=2, sort_keys=True))
        except Exception as exc:  # pragma: no cover - best-effort persistence
            self.logger.debug("Unable to persist global defaults: %s", exc)
