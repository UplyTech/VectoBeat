"""Configuration loader for VectoBeat.

This module centralises configuration concerns: it loads ``config.yml``,
overrides with environment variables (``.env``) and exposes globally accessible
objects the rest of the code base can rely on.
"""

import os
import re
from pathlib import Path
from typing import Dict, List

import json
import yaml
from dotenv import find_dotenv, load_dotenv

from . import managed
from .schema import (
    AnalyticsConfig,
    AppConfig,
    AlertsConfig,
    AutoplayConfig,
    CacheConfig,
    ChaosConfig,
    ControlPanelAPIConfig,
    CrossfadeConfig,
    LavalinkConfig,
    MetricsConfig,
    QueueTelemetryConfig,
    QueueSyncConfig,
    RedisConfig,
    ScalingConfig,
    SearchLimitsConfig,
    SensitiveCommandConfig,
    StatusAPIConfig,
)

# Resolve env file precedence: .env.local (dev), .env.production (prod), then .env
_base_dir = Path(__file__).resolve().parents[2]
_env_files = [".env.local", ".env.production", ".env"]
_loaded = False
for _candidate in _env_files:
    _path = _base_dir / _candidate
    if _path.exists():
        load_dotenv(_path)
        _loaded = True
        break
if not _loaded:
    dotenv_path = find_dotenv(usecwd=True)
    if dotenv_path:
        load_dotenv(dotenv_path)
    else:
        load_dotenv()  # Allows local development without exporting environment variables.


# From here on the values of the Control Panel are in the environment, see managed.py.
managed.load_for_bot()


def _expand_env_vars(content: str) -> str:
    """Expand environment variables of form ${VAR} or ${VAR:default}."""
    pattern = re.compile(r'\$\{(\w+)(?::([^}]*))?\}')

    def replace(match):
        var_name = match.group(1)
        default_value = match.group(2)
        value = os.getenv(var_name)

        if value is not None:
            return value
        if default_value is not None:
            return default_value
        return ""

    return pattern.sub(replace, content)


def _load_yaml(path: str) -> Dict:
    """Load a YAML config file, returning an empty dict if the file is blank."""
    raw_path = Path(path)
    candidates = [raw_path]

    if not raw_path.is_absolute():
        candidates.append(_base_dir / raw_path)
        # Common misconfig: CONFIG_PATH=./bot/config.yml while running from bot/
        if raw_path.parts and raw_path.parts[0] == "bot":
            candidates.append(_base_dir / Path(*raw_path.parts[1:]))

    for candidate in candidates:
        if candidate.exists():
            resolved = candidate
            break
    else:
        raise FileNotFoundError(f"Config file not found; tried: {[str(c) for c in candidates]}")

    with resolved.open("r", encoding="utf-8") as handle:
        content = handle.read()
        expanded_content = _expand_env_vars(content)
        data = yaml.safe_load(expanded_content)
        return data or {}


_raw = _load_yaml(os.getenv("CONFIG_PATH", "config.yml"))
CONFIG = AppConfig(**_raw)

# Load version from package.json
try:
    with (_base_dir / "package.json").open("r", encoding="utf-8") as f:
        _pkg = json.load(f)
        VERSION = _pkg.get("version", "2.3.4")
except (FileNotFoundError, json.JSONDecodeError):
    VERSION = "2.3.4"

# .env overrides for Bot Intents
def _flag(value: str) -> bool:
    return value.strip().lower() in ("1", "true", "yes", "on")


intents_members = os.getenv("BOT_INTENTS_MEMBERS")
if intents_members:
    CONFIG.bot.intents.members = _flag(intents_members)

intents_message_content = os.getenv("BOT_MESSAGE_CONTENT")
if intents_message_content:
    CONFIG.bot.intents.message_content = _flag(intents_message_content)

intents_presences = os.getenv("BOT_PRESENCES")
if intents_presences:
    CONFIG.bot.intents.presences = _flag(intents_presences)

# Further bots for further voice channels, see services/extra_bots.py. Separated by commas.
EXTRA_BOT_TOKENS = [entry.strip() for entry in (os.getenv("EXTRA_BOT_TOKENS") or "").split(",") if entry.strip()]

# .env overrides for Lavalink (if provided)
host = os.getenv("LAVALINK_HOST")
port = os.getenv("LAVALINK_PORT")
pwd = os.getenv("LAVALINK_PASSWORD")
https = os.getenv("LAVALINK_HTTPS")
name = os.getenv("LAVALINK_NAME")
region = os.getenv("LAVALINK_REGION")
if host or port or pwd or https or name or region:
    CONFIG.lavalink = LavalinkConfig(
        host=host or CONFIG.lavalink.host,
        port=int(port) if port else CONFIG.lavalink.port,
        password=pwd or CONFIG.lavalink.password,
        https=(https.lower() == "true") if isinstance(https, str) else CONFIG.lavalink.https,
        name=name or CONFIG.lavalink.name,
        region=region or CONFIG.lavalink.region,
    )


def parse_lavalink_nodes(raw_value: str):
    """Parse LAVALINK_NODES; stop with its own message when it is not a JSON list.

    Silently ignoring a typo here used to drop every configured node and fall
    back to LAVALINK_HOST, which then failed with a misleading password error.
    """
    try:
        parsed_value = json.loads(raw_value)
    except json.JSONDecodeError as exc:
        raise SystemExit(
            f"VectoBeat: LAVALINK_NODES is not valid JSON ({exc.msg}, line {exc.lineno} column {exc.colno})."
            ' Expected a list like [{"name":"main","host":"...","port":2333,"password":"...","https":false}].'
        ) from None
    if not isinstance(parsed_value, list):
        raise SystemExit("VectoBeat: LAVALINK_NODES must be a JSON list of node objects.")
    return parsed_value


nodes_env = os.getenv("LAVALINK_NODES")
if nodes_env and nodes_env.strip():
    parsed = parse_lavalink_nodes(nodes_env)

    if isinstance(parsed, list):
        nodes: List[LavalinkConfig] = []
        for idx, raw in enumerate(parsed):
            if not isinstance(raw, dict):
                continue
            nodes.append(
                LavalinkConfig(
                    host=raw.get("host", CONFIG.lavalink.host),
                    port=int(raw.get("port", CONFIG.lavalink.port)),
                    password=raw.get("password", CONFIG.lavalink.password),
                    https=bool(raw.get("https", CONFIG.lavalink.https)),
                    name=raw.get("name") or f"node{idx+1}",
                    region=raw.get("region", CONFIG.lavalink.region),
                )
            )
        if nodes:
            CONFIG.lavalink_nodes = nodes

if CONFIG.lavalink_nodes:
    deduped = []
    seen = set()
    for node in CONFIG.lavalink_nodes:
        if node.name in seen:
            continue
        seen.add(node.name)
        deduped.append(node)
    CONFIG.lavalink_nodes = deduped
    CONFIG.lavalink = CONFIG.lavalink_nodes[0]
else:
    CONFIG.lavalink_nodes = [CONFIG.lavalink]

# Empty, the old config.yml fallback, or the Lavalink stock default.
_INSECURE_LAVALINK_PASSWORDS = {"", "default_password", "youshallnotpass"}


def require_lavalink_passwords(nodes: List[LavalinkConfig]) -> None:
    """Stop the bot when a Lavalink node has no real password.

    The password comes from ``LAVALINK_PASSWORD`` or, per node, from
    ``LAVALINK_NODES``. There is deliberately no built-in fallback.
    """
    missing = [node.name for node in nodes if (node.password or "").strip() in _INSECURE_LAVALINK_PASSWORDS]
    if missing:
        raise SystemExit(
            "VectoBeat: no Lavalink password for node(s) "
            + ", ".join(missing)
            + ". Set LAVALINK_PASSWORD, or a password per node in LAVALINK_NODES (Control Panel, Settings, Music)."
            " The bot does not start with an empty or default password."
        )


require_lavalink_passwords(CONFIG.lavalink_nodes)

redis_host = os.getenv("REDIS_HOST")
redis_port = os.getenv("REDIS_PORT")
redis_user = os.getenv("REDIS_USERNAME")
redis_pwd = os.getenv("REDIS_PASSWORD")
redis_db = os.getenv("REDIS_DB")
redis_ca_path = os.getenv("REDIS_CA_PATH")
if redis_host or redis_port or redis_user or redis_pwd or redis_db or redis_ca_path:
    CONFIG.redis = RedisConfig(
        host=redis_host or CONFIG.redis.host,
        port=int(redis_port) if redis_port else CONFIG.redis.port,
        username=redis_user or CONFIG.redis.username,
        password=redis_pwd or CONFIG.redis.password,
        db=int(redis_db) if redis_db else CONFIG.redis.db,
        ca_path=redis_ca_path or CONFIG.redis.ca_path,
    )

# Empty, or the old config.yml fallback. Redis holds the guild playlists and
# is a shared instance, so it is never used without a password.
_INSECURE_REDIS_PASSWORDS = {"", "default_password"}


def require_redis_password(config: RedisConfig) -> None:
    """Stop the bot when Redis has no real password (same rule as Lavalink)."""
    if (config.password or "").strip() in _INSECURE_REDIS_PASSWORDS:
        raise SystemExit(
            "VectoBeat: no Redis password. Set REDIS_PASSWORD."
            " The bot does not start with an empty or default password."
        )


require_redis_password(CONFIG.redis)

autoplay_limit = os.getenv("AUTOPLAY_DISCOVERY_LIMIT")
autoplay_random = os.getenv("AUTOPLAY_RANDOM_PICK")
if autoplay_limit or autoplay_random:
    CONFIG.autoplay = AutoplayConfig(
        discovery_limit=int(autoplay_limit) if autoplay_limit else CONFIG.autoplay.discovery_limit,
        random_pick=(
            autoplay_random.lower() == "true"
            if isinstance(autoplay_random, str)
            else CONFIG.autoplay.random_pick
        ),
    )

crossfade_enabled = os.getenv("CROSSFADE_ENABLED")
crossfade_duration = os.getenv("CROSSFADE_DURATION_MS")
crossfade_steps = os.getenv("CROSSFADE_STEPS")
crossfade_floor = os.getenv("CROSSFADE_FLOOR_VOLUME")
if crossfade_enabled or crossfade_duration or crossfade_steps or crossfade_floor:
    CONFIG.crossfade = CrossfadeConfig(
        enabled=(
            crossfade_enabled.lower() == "true"
            if isinstance(crossfade_enabled, str)
            else CONFIG.crossfade.enabled
        ),
        duration_ms=int(crossfade_duration) if crossfade_duration else CONFIG.crossfade.duration_ms,
        fade_steps=int(crossfade_steps) if crossfade_steps else CONFIG.crossfade.fade_steps,
        floor_volume=float(crossfade_floor) if crossfade_floor else CONFIG.crossfade.floor_volume,
    )

metrics_enabled = os.getenv("METRICS_ENABLED")
metrics_host = os.getenv("METRICS_HOST")
metrics_port = os.getenv("METRICS_PORT")
metrics_interval = os.getenv("METRICS_INTERVAL")
if metrics_enabled or metrics_host or metrics_port or metrics_interval:
    CONFIG.metrics = MetricsConfig(
        enabled=(metrics_enabled.lower() == "true") if isinstance(metrics_enabled, str) else CONFIG.metrics.enabled,
        host=metrics_host or CONFIG.metrics.host,
        port=int(metrics_port) if metrics_port else CONFIG.metrics.port,
        collection_interval=int(metrics_interval) if metrics_interval else CONFIG.metrics.collection_interval,
    )

status_enabled = os.getenv("STATUS_API_ENABLED")
status_host = os.getenv("STATUS_API_HOST")
status_port = os.getenv("STATUS_API_PORT")
status_key = os.getenv("STATUS_API_KEY")
status_cache = os.getenv("STATUS_API_CACHE_TTL")
status_allow_unauth = os.getenv("STATUS_API_ALLOW_UNAUTHENTICATED") or os.getenv("STATUS_API_ALLOW_OPEN")
status_push = os.getenv("STATUS_API_PUSH_URL")
status_push_token = os.getenv("STATUS_API_PUSH_SECRET")
status_push_interval = os.getenv("STATUS_API_PUSH_INTERVAL")
status_event = os.getenv("STATUS_API_EVENT_URL")
status_event_token = (
    os.getenv("STATUS_API_EVENT_SECRET")
    or status_push_token
    or status_key
    or os.getenv("BOT_STATUS_API_KEY")
)
status_usage = os.getenv("STATUS_API_USAGE_URL")
status_usage_token = os.getenv("STATUS_API_USAGE_SECRET")
status_control_start_cmd = os.getenv("STATUS_CONTROL_START_CMD")
status_control_stop_cmd = os.getenv("STATUS_CONTROL_STOP_CMD")
status_control_reload_cmd = os.getenv("STATUS_CONTROL_RELOAD_CMD")
status_control_reload_commands_cmd = os.getenv("STATUS_CONTROL_RELOAD_COMMANDS_CMD")
status_control_restart_frontend_cmd = os.getenv("STATUS_CONTROL_RESTART_FRONTEND_CMD")
if (
    status_enabled
    or status_host
    or status_port
    or status_key
    or status_cache
    or status_push
    or status_push_token
    or status_push_interval
    or status_event
    or status_event_token
    or status_usage
    or status_usage_token
    or status_control_start_cmd
    or status_control_stop_cmd
    or status_control_reload_cmd
    or status_control_reload_commands_cmd
    or status_control_restart_frontend_cmd
):
    CONFIG.status_api = StatusAPIConfig(
        enabled=(status_enabled.lower() == "true") if isinstance(status_enabled, str) else CONFIG.status_api.enabled,
        host=status_host or CONFIG.status_api.host,
        port=int(status_port) if status_port else CONFIG.status_api.port,
        api_key=status_key or CONFIG.status_api.api_key,
        allow_unauthenticated=(status_allow_unauth.lower() == "true") if isinstance(status_allow_unauth, str) else CONFIG.status_api.allow_unauthenticated,
        cache_ttl_seconds=int(status_cache) if status_cache else CONFIG.status_api.cache_ttl_seconds,
        push_endpoint=status_push or CONFIG.status_api.push_endpoint,
        push_token=status_push_token or status_key or CONFIG.status_api.push_token,
        push_interval_seconds=int(status_push_interval) if status_push_interval else CONFIG.status_api.push_interval_seconds,
        event_endpoint=status_event or CONFIG.status_api.event_endpoint,
        event_token=status_event_token or status_push_token or status_key or CONFIG.status_api.event_token,
        usage_endpoint=status_usage or CONFIG.status_api.usage_endpoint,
        usage_token=status_usage_token or status_event_token or status_push_token or status_key or CONFIG.status_api.usage_token,
        control_start_cmd=status_control_start_cmd or CONFIG.status_api.control_start_cmd,
        control_stop_cmd=status_control_stop_cmd or CONFIG.status_api.control_stop_cmd,
        control_reload_cmd=status_control_reload_cmd or CONFIG.status_api.control_reload_cmd,
        control_reload_commands_cmd=status_control_reload_commands_cmd
        or CONFIG.status_api.control_reload_commands_cmd,
        control_restart_frontend_cmd=status_control_restart_frontend_cmd
        or CONFIG.status_api.control_restart_frontend_cmd,
    )

chaos_enabled = os.getenv("CHAOS_ENABLED")
chaos_interval = os.getenv("CHAOS_INTERVAL_MINUTES")
chaos_scenarios = os.getenv("CHAOS_SCENARIOS")
chaos_guilds = os.getenv("CHAOS_GUILD_ALLOWLIST")
if chaos_enabled or chaos_interval or chaos_scenarios or chaos_guilds:
    scenarios = CONFIG.chaos.scenarios
    if chaos_scenarios:
        scenarios = [item.strip() for item in chaos_scenarios.split(",") if item.strip()]
    guilds = CONFIG.chaos.guild_allowlist
    if chaos_guilds:
        guilds = [int(item.strip()) for item in chaos_guilds.split(",") if item.strip().isdigit()]
    CONFIG.chaos = ChaosConfig(
        enabled=(chaos_enabled.lower() == "true") if isinstance(chaos_enabled, str) else CONFIG.chaos.enabled,
        interval_minutes=int(chaos_interval) if chaos_interval else CONFIG.chaos.interval_minutes,
        scenarios=scenarios,
        guild_allowlist=guilds,
    )

scaling_enabled = os.getenv("SCALING_ENABLED")
scaling_endpoint = os.getenv("SCALING_ENDPOINT")
scaling_provider = os.getenv("SCALING_PROVIDER")
scaling_token = os.getenv("SCALING_AUTH_TOKEN")
scaling_interval = os.getenv("SCALING_INTERVAL_SECONDS")
scaling_cooldown = os.getenv("SCALING_COOLDOWN_SECONDS")
scaling_targets = os.getenv("SCALING_TARGETS")
if (
    scaling_enabled
    or scaling_endpoint
    or scaling_provider
    or scaling_token
    or scaling_interval
    or scaling_cooldown
    or scaling_targets
):
    target_guilds = CONFIG.scaling.target_guilds_per_shard
    target_players = CONFIG.scaling.target_players_per_node
    min_shards = CONFIG.scaling.min_shards
    max_shards = CONFIG.scaling.max_shards
    min_nodes = CONFIG.scaling.min_lavalink_nodes
    max_nodes = CONFIG.scaling.max_lavalink_nodes
    if scaling_targets:
        parts = scaling_targets.split(",")
        if len(parts) >= 2:
            try:
                target_guilds = int(parts[0])
                target_players = int(parts[1])
            except ValueError:
                pass
    CONFIG.scaling = ScalingConfig(
        enabled=(scaling_enabled.lower() == "true") if isinstance(scaling_enabled, str) else CONFIG.scaling.enabled,
        provider=scaling_provider or CONFIG.scaling.provider,
        endpoint=scaling_endpoint or CONFIG.scaling.endpoint,
        auth_token=scaling_token or CONFIG.scaling.auth_token,
        interval_seconds=int(scaling_interval) if scaling_interval else CONFIG.scaling.interval_seconds,
        cooldown_seconds=int(scaling_cooldown) if scaling_cooldown else CONFIG.scaling.cooldown_seconds,
        target_guilds_per_shard=target_guilds,
        target_players_per_node=target_players,
        min_shards=min_shards,
        max_shards=max_shards,
        min_lavalink_nodes=min_nodes,
        max_lavalink_nodes=max_nodes,
    )

analytics_enabled = os.getenv("ANALYTICS_ENABLED")
analytics_endpoint = os.getenv("ANALYTICS_ENDPOINT")
analytics_key = os.getenv("ANALYTICS_API_KEY")
analytics_flush = os.getenv("ANALYTICS_FLUSH_INTERVAL")
analytics_batch = os.getenv("ANALYTICS_BATCH_SIZE")
analytics_path = os.getenv("ANALYTICS_STORAGE_PATH")
analytics_salt = os.getenv("ANALYTICS_HASH_SALT")
if (
    analytics_enabled
    or analytics_endpoint
    or analytics_key
    or analytics_flush
    or analytics_batch
    or analytics_path
    or analytics_salt
):
    CONFIG.analytics = AnalyticsConfig(
        enabled=(
            analytics_enabled.lower() == "true"
            if isinstance(analytics_enabled, str)
            else CONFIG.analytics.enabled
        ),
        endpoint=analytics_endpoint or CONFIG.analytics.endpoint,
        api_key=analytics_key or CONFIG.analytics.api_key,
        flush_interval_seconds=int(analytics_flush)
        if analytics_flush
        else CONFIG.analytics.flush_interval_seconds,
        batch_size=int(analytics_batch) if analytics_batch else CONFIG.analytics.batch_size,
        storage_path=analytics_path or CONFIG.analytics.storage_path,
        hash_salt=analytics_salt or CONFIG.analytics.hash_salt,
    )

telemetry_enabled = os.getenv("QUEUE_TELEMETRY_ENABLED")
telemetry_endpoint = os.getenv("QUEUE_TELEMETRY_ENDPOINT")
telemetry_key = os.getenv("QUEUE_TELEMETRY_API_KEY")
telemetry_include = os.getenv("QUEUE_TELEMETRY_INCLUDE_GUILD")
# Fallback to control-panel ingest if explicit endpoint is not provided
default_telemetry_endpoint = None
if CONFIG.control_panel_api.enabled and CONFIG.control_panel_api.base_url:
    default_telemetry_endpoint = CONFIG.control_panel_api.base_url.rstrip("/") + "/api/telemetry/ingest"
if not telemetry_endpoint and os.getenv("TELEMETRY_INGEST_URL"):
    telemetry_endpoint = os.getenv("TELEMETRY_INGEST_URL")
if telemetry_enabled or telemetry_endpoint or telemetry_key or telemetry_include or default_telemetry_endpoint:
    CONFIG.queue_telemetry = QueueTelemetryConfig(
        enabled=(
            telemetry_enabled.lower() == "true"
            if isinstance(telemetry_enabled, str)
            else CONFIG.queue_telemetry.enabled
        ),
        endpoint=telemetry_endpoint or default_telemetry_endpoint or CONFIG.queue_telemetry.endpoint,
        api_key=telemetry_key or CONFIG.queue_telemetry.api_key or CONFIG.control_panel_api.api_key,
        include_guild_metadata=(
            telemetry_include.lower() == "true"
            if isinstance(telemetry_include, str)
            else CONFIG.queue_telemetry.include_guild_metadata
        ),
    )

alerts_moderator = os.getenv("ALERTS_MODERATOR_ENDPOINT")
alerts_incident = os.getenv("ALERTS_INCIDENT_ENDPOINT")
alerts_priority = os.getenv("ALERTS_PRIORITY_ENDPOINT")
alerts_compliance = os.getenv("ALERTS_COMPLIANCE_ENDPOINT")
alerts_key = os.getenv("ALERTS_API_KEY")
if alerts_moderator or alerts_incident or alerts_priority or alerts_compliance or alerts_key:
    CONFIG.alerts = AlertsConfig(
        moderator_endpoint=alerts_moderator or CONFIG.alerts.moderator_endpoint,
        incident_endpoint=alerts_incident or CONFIG.alerts.incident_endpoint,
        priority_endpoint=alerts_priority or CONFIG.alerts.priority_endpoint,
        compliance_endpoint=alerts_compliance or CONFIG.alerts.compliance_endpoint,
        api_key=alerts_key or CONFIG.alerts.api_key,
    )

cache_search_enabled = os.getenv("CACHE_SEARCH_ENABLED")
cache_search_ttl = os.getenv("CACHE_SEARCH_TTL_SECONDS")
cache_search_max = os.getenv("CACHE_SEARCH_MAX_ENTRIES")
if cache_search_enabled or cache_search_ttl or cache_search_max:
    CONFIG.cache = CacheConfig(
        search_enabled=(
            cache_search_enabled.lower() == "true"
            if isinstance(cache_search_enabled, str)
            else CONFIG.cache.search_enabled
        ),
        search_ttl_seconds=int(cache_search_ttl) if cache_search_ttl else CONFIG.cache.search_ttl_seconds,
        search_max_entries=int(cache_search_max) if cache_search_max else CONFIG.cache.search_max_entries,
    )

search_base = os.getenv("SEARCH_BASE_RESULTS")
search_max = os.getenv("SEARCH_MAX_RESULTS")
search_min = os.getenv("SEARCH_MIN_RESULTS")
search_latency = os.getenv("SEARCH_HIGH_LATENCY_THRESHOLD_MS")
if search_base or search_max or search_min or search_latency:
    CONFIG.search_limits = SearchLimitsConfig(
        base_results=int(search_base) if search_base else CONFIG.search_limits.base_results,
        max_results=int(search_max) if search_max else CONFIG.search_limits.max_results,
        min_results=int(search_min) if search_min else CONFIG.search_limits.min_results,
        high_latency_threshold_ms=int(search_latency)
        if search_latency
        else CONFIG.search_limits.high_latency_threshold_ms,
    )

control_api_enabled = os.getenv("CONTROL_PANEL_API_ENABLED")
control_api_base = os.getenv("CONTROL_PANEL_API_BASE_URL")
control_api_key = os.getenv("CONTROL_PANEL_API_KEY")
control_api_timeout = os.getenv("CONTROL_PANEL_API_TIMEOUT")
control_api_cache = os.getenv("CONTROL_PANEL_API_CACHE_TTL")
if (
    control_api_enabled
    or control_api_base
    or control_api_key
    or control_api_timeout
    or control_api_cache
):
    CONFIG.control_panel_api = ControlPanelAPIConfig(
        enabled=(
            control_api_enabled.lower() == "true"
            if isinstance(control_api_enabled, str)
            else CONFIG.control_panel_api.enabled
        ),
        base_url=control_api_base or CONFIG.control_panel_api.base_url,
        api_key=control_api_key or CONFIG.control_panel_api.api_key,
        timeout_seconds=int(control_api_timeout)
        if control_api_timeout
        else CONFIG.control_panel_api.timeout_seconds,
        cache_ttl_seconds=int(control_api_cache)
        if control_api_cache
        else CONFIG.control_panel_api.cache_ttl_seconds,
    )

queue_sync_enabled = os.getenv("QUEUE_SYNC_ENABLED")
queue_sync_endpoint = os.getenv("QUEUE_SYNC_ENDPOINT")
queue_sync_key = os.getenv("QUEUE_SYNC_API_KEY")
if queue_sync_enabled or queue_sync_endpoint or queue_sync_key:
    CONFIG.queue_sync = QueueSyncConfig(
        enabled=(
            queue_sync_enabled.lower() == "true"
            if isinstance(queue_sync_enabled, str)
            else CONFIG.queue_sync.enabled
        ),
        endpoint=queue_sync_endpoint or CONFIG.queue_sync.endpoint,
        api_key=queue_sync_key or CONFIG.queue_sync.api_key,
    )

bot_list_token = os.getenv("DISCORD_BOT_LIST_TOKEN")
if bot_list_token:
    CONFIG.bot_list.discord_bot_list_token = bot_list_token


def _ids_from_env(var_name: str) -> List[int]:
    raw = os.getenv(var_name)
    if not raw:
        return []
    ids: List[int] = []
    for chunk in raw.split(","):
        chunk = chunk.strip()
        if chunk.isdigit():
            ids.append(int(chunk))
    return ids


def _roles_from_env(var_name: str) -> Dict[str, int]:
    """Read ``helper:123,songs-gold:456``."""
    pairs = (entry.partition(":") for entry in (os.getenv(var_name) or "").split(","))
    return {name.strip(): int(role) for name, _, role in ((n, c, r.strip()) for n, c, r in pairs) if name.strip() and role.isdigit()}


_community = {
    field: ids[0]
    for field, variable in {
        "guild_id": "COMMUNITY_GUILD_ID",
        "forum_channel_id": "COMMUNITY_FORUM_CHANNEL_ID",
        "ideas_channel_id": "COMMUNITY_IDEAS_CHANNEL_ID",
        "events_channel_id": "COMMUNITY_EVENTS_CHANNEL_ID",
        "blog_channel_id": "COMMUNITY_BLOG_CHANNEL_ID",
    }.items()
    if (ids := _ids_from_env(variable))
}
if _community or os.getenv("COMMUNITY_ROLES"):
    CONFIG.community = CONFIG.community.model_copy(
        update={**_community, "roles": _roles_from_env("COMMUNITY_ROLES") or CONFIG.community.roles}
    )

success_ids = _ids_from_env("SUCCESS_POD_STAFF_IDS")
concierge_ids = _ids_from_env("CONCIERGE_STAFF_IDS")
compliance_ids = _ids_from_env("COMPLIANCE_EXPORT_ADMIN_IDS")
if success_ids or concierge_ids or compliance_ids:
    CONFIG.security = SensitiveCommandConfig(
        success_pod_staff_ids=success_ids or CONFIG.security.success_pod_staff_ids,
        concierge_staff_ids=concierge_ids or CONFIG.security.concierge_staff_ids,
        compliance_export_admin_ids=compliance_ids or CONFIG.security.compliance_export_admin_ids,
    )

_discord_token = os.getenv("DISCORD_TOKEN")
if not _discord_token:
    raise RuntimeError("DISCORD_TOKEN is missing. Enter it in the Control Panel under Settings, Discord")
DISCORD_TOKEN: str = _discord_token
