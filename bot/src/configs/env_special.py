"""Environment variables that need more than a look at their text: lists, pairs and fallbacks."""

import os
from typing import Dict, List

from src.configs.env_overrides import first_set, replace_fields, yes
from src.configs.schema import AppConfig

COMMUNITY_IDS = {
    "guild_id": "COMMUNITY_GUILD_ID",
    "forum_channel_id": "COMMUNITY_FORUM_CHANNEL_ID",
    "ideas_channel_id": "COMMUNITY_IDEAS_CHANNEL_ID",
    "events_channel_id": "COMMUNITY_EVENTS_CHANNEL_ID",
    "blog_channel_id": "COMMUNITY_BLOG_CHANNEL_ID",
}
STAFF_IDS = {
    "success_pod_staff_ids": "SUCCESS_POD_STAFF_IDS",
    "concierge_staff_ids": "CONCIERGE_STAFF_IDS",
    "compliance_export_admin_ids": "COMPLIANCE_EXPORT_ADMIN_IDS",
}


def _flag(value: str) -> bool:
    return value.strip().lower() in ("1", "true", "yes", "on")


def _list(name: str) -> List[str]:
    return [entry.strip() for entry in (os.getenv(name) or "").split(",") if entry.strip()]


def _ids(name: str) -> List[int]:
    return [int(entry) for entry in _list(name) if entry.isdigit()]


def _roles(name: str) -> Dict[str, int]:
    """Read ``helper:123,songs-gold:456``."""
    pairs = ((key.strip(), role.strip()) for key, _, role in (entry.partition(":") for entry in _list(name)))
    return {key: int(role) for key, role in pairs if key and role.isdigit()}


def extra_bot_tokens() -> List[str]:
    """Further bots for further voice channels, see services/extra_bots.py."""
    return _list("EXTRA_BOT_TOKENS")


def apply_special(config: AppConfig) -> None:
    for field, name in {"members": "BOT_INTENTS_MEMBERS", "message_content": "BOT_MESSAGE_CONTENT", "presences": "BOT_PRESENCES"}.items():
        if value := os.getenv(name):
            setattr(config.bot.intents, field, _flag(value))
    _chaos(config)
    _scaling(config)
    _queue_telemetry(config)
    community = {field: ids[0] for field, name in COMMUNITY_IDS.items() if (ids := _ids(name))}
    replace_fields(config, "community", {**community, **({"roles": roles} if (roles := _roles("COMMUNITY_ROLES")) else {})})
    replace_fields(config, "security", {field: ids for field, name in STAFF_IDS.items() if (ids := _ids(name))})


def _chaos(config: AppConfig) -> None:
    values: Dict = {}
    if enabled := os.getenv("CHAOS_ENABLED"):
        values["enabled"] = yes(enabled)
    if minutes := os.getenv("CHAOS_INTERVAL_MINUTES"):
        values["interval_minutes"] = int(minutes)
    if os.getenv("CHAOS_SCENARIOS"):
        values["scenarios"] = _list("CHAOS_SCENARIOS")
    if os.getenv("CHAOS_GUILD_ALLOWLIST"):
        values["guild_allowlist"] = _ids("CHAOS_GUILD_ALLOWLIST")
    replace_fields(config, "chaos", values)


def _scaling(config: AppConfig) -> None:
    values: Dict = {}
    if enabled := os.getenv("SCALING_ENABLED"):
        values["enabled"] = yes(enabled)
    for field, name in {"provider": "SCALING_PROVIDER", "endpoint": "SCALING_ENDPOINT", "auth_token": "SCALING_AUTH_TOKEN"}.items():
        if value := os.getenv(name):
            values[field] = value
    for field, name in {"interval_seconds": "SCALING_INTERVAL_SECONDS", "cooldown_seconds": "SCALING_COOLDOWN_SECONDS"}.items():
        if value := os.getenv(name):
            values[field] = int(value)
    targets = (os.getenv("SCALING_TARGETS") or "").split(",")  # servers per shard, players per music server
    try:
        values.update(target_guilds_per_shard=int(targets[0]), target_players_per_node=int(targets[1]))
    except (ValueError, IndexError):
        pass
    replace_fields(config, "scaling", values)


def _queue_telemetry(config: AppConfig) -> None:
    """Without an address of its own it goes to the website."""
    values: Dict = {}
    panel = config.control_panel_api
    website = f"{panel.base_url.rstrip('/')}/api/telemetry/ingest" if panel.enabled and panel.base_url else None
    if endpoint := first_set("QUEUE_TELEMETRY_ENDPOINT", "TELEMETRY_INGEST_URL") or website:
        values["endpoint"] = endpoint
    for field, name in {"enabled": "QUEUE_TELEMETRY_ENABLED", "include_guild_metadata": "QUEUE_TELEMETRY_INCLUDE_GUILD"}.items():
        if value := os.getenv(name):
            values[field] = yes(value)
    key = os.getenv("QUEUE_TELEMETRY_API_KEY") or (config.queue_telemetry.api_key or panel.api_key if values else None)
    replace_fields(config, "queue_telemetry", {**values, **({"api_key": key} if key else {})})
