"""Environment variables that replace single values of ``config.yml``.

One line per value: section, field, variables (the first one that is set counts) and kind.
"""

import os
from typing import Any, Callable, Dict, Optional, Tuple

from src.configs.schema import AppConfig

Field = Tuple[Tuple[str, ...], Callable[[str], Any]]


def yes(value: str) -> bool:
    return value.lower() == "true"


def _fields(kind: Callable[[str], Any], **names: str) -> Dict[str, Field]:
    return {field: (tuple(variables.split()), kind) for field, variables in names.items()}


OVERRIDES: Dict[str, Dict[str, Field]] = {
    "redis": {
        **_fields(str, host="REDIS_HOST", username="REDIS_USERNAME", password="REDIS_PASSWORD", ca_path="REDIS_CA_PATH"),
        **_fields(int, port="REDIS_PORT", db="REDIS_DB"),
    },
    "autoplay": {**_fields(int, discovery_limit="AUTOPLAY_DISCOVERY_LIMIT"), **_fields(yes, random_pick="AUTOPLAY_RANDOM_PICK")},
    "crossfade": {
        **_fields(yes, enabled="CROSSFADE_ENABLED"),
        **_fields(int, duration_ms="CROSSFADE_DURATION_MS", fade_steps="CROSSFADE_STEPS"),
        **_fields(float, floor_volume="CROSSFADE_FLOOR_VOLUME"),
    },
    "metrics": {
        **_fields(yes, enabled="METRICS_ENABLED"),
        **_fields(str, host="METRICS_HOST"),
        **_fields(int, port="METRICS_PORT", collection_interval="METRICS_INTERVAL"),
    },
    "status_api": {
        **_fields(
            yes,
            enabled="STATUS_API_ENABLED",
            allow_unauthenticated="STATUS_API_ALLOW_UNAUTHENTICATED STATUS_API_ALLOW_OPEN",
        ),
        **_fields(
            int,
            port="STATUS_API_PORT",
            cache_ttl_seconds="STATUS_API_CACHE_TTL",
            push_interval_seconds="STATUS_API_PUSH_INTERVAL",
        ),
        **_fields(
            str,
            host="STATUS_API_HOST",
            api_key="STATUS_API_KEY",
            push_endpoint="STATUS_API_PUSH_URL",
            push_token="STATUS_API_PUSH_SECRET STATUS_API_KEY",
            event_endpoint="STATUS_API_EVENT_URL",
            event_token="STATUS_API_EVENT_SECRET STATUS_API_PUSH_SECRET STATUS_API_KEY BOT_STATUS_API_KEY",
            usage_endpoint="STATUS_API_USAGE_URL",
            usage_token="STATUS_API_USAGE_SECRET STATUS_API_EVENT_SECRET STATUS_API_PUSH_SECRET STATUS_API_KEY BOT_STATUS_API_KEY",
            control_start_cmd="STATUS_CONTROL_START_CMD",
            control_stop_cmd="STATUS_CONTROL_STOP_CMD",
            control_reload_cmd="STATUS_CONTROL_RELOAD_CMD",
            control_reload_commands_cmd="STATUS_CONTROL_RELOAD_COMMANDS_CMD",
            control_restart_frontend_cmd="STATUS_CONTROL_RESTART_FRONTEND_CMD",
        ),
    },
    "analytics": {
        **_fields(yes, enabled="ANALYTICS_ENABLED"),
        **_fields(int, flush_interval_seconds="ANALYTICS_FLUSH_INTERVAL", batch_size="ANALYTICS_BATCH_SIZE"),
        **_fields(
            str,
            endpoint="ANALYTICS_ENDPOINT",
            api_key="ANALYTICS_API_KEY",
            storage_path="ANALYTICS_STORAGE_PATH",
            hash_salt="ANALYTICS_HASH_SALT",
        ),
    },
    "alerts": _fields(
        str,
        moderator_endpoint="ALERTS_MODERATOR_ENDPOINT",
        incident_endpoint="ALERTS_INCIDENT_ENDPOINT",
        priority_endpoint="ALERTS_PRIORITY_ENDPOINT",
        compliance_endpoint="ALERTS_COMPLIANCE_ENDPOINT",
        api_key="ALERTS_API_KEY",
    ),
    "cache": {
        **_fields(yes, search_enabled="CACHE_SEARCH_ENABLED"),
        **_fields(int, search_ttl_seconds="CACHE_SEARCH_TTL_SECONDS", search_max_entries="CACHE_SEARCH_MAX_ENTRIES"),
    },
    "search_limits": _fields(
        int,
        base_results="SEARCH_BASE_RESULTS",
        max_results="SEARCH_MAX_RESULTS",
        min_results="SEARCH_MIN_RESULTS",
        high_latency_threshold_ms="SEARCH_HIGH_LATENCY_THRESHOLD_MS",
    ),
    "control_panel_api": {
        **_fields(yes, enabled="CONTROL_PANEL_API_ENABLED"),
        **_fields(str, base_url="CONTROL_PANEL_API_BASE_URL", api_key="CONTROL_PANEL_API_KEY"),
        **_fields(int, timeout_seconds="CONTROL_PANEL_API_TIMEOUT", cache_ttl_seconds="CONTROL_PANEL_API_CACHE_TTL"),
    },
    "queue_sync": {
        **_fields(yes, enabled="QUEUE_SYNC_ENABLED"),
        **_fields(str, endpoint="QUEUE_SYNC_ENDPOINT", api_key="QUEUE_SYNC_API_KEY"),
    },
    "bot_list": _fields(str, discord_bot_list_token="DISCORD_BOT_LIST_TOKEN"),
}


def first_set(*variables: str) -> Optional[str]:
    return next((value for name in variables if (value := os.getenv(name))), None)


def replace_fields(config: AppConfig, section: str, values: Dict[str, Any]) -> None:
    """Replace values of a section and check them like those from the file."""
    if values:
        old = getattr(config, section)
        setattr(config, section, type(old)(**{**old.model_dump(), **values}))


def apply_overrides(config: AppConfig) -> None:
    for section, fields in OVERRIDES.items():
        found = {field: kind(value) for field, (names, kind) in fields.items() if (value := first_set(*names))}
        replace_fields(config, section, found)
