"""Services the bot talks to."""

from typing import Optional, List

from pydantic import BaseModel, field_validator


class LavalinkConfig(BaseModel):
    """Connection settings for the Lavalink cluster."""

    host: str = "192.186.172.12"
    port: int = 2333
    password: str = "youshallnotpass"
    https: bool = False
    name: str = "main"
    region: str = "eu"

    @field_validator("host", "password", "name", "region", mode="before")
    @classmethod
    def _strip_strings(cls, value: str):
        """Ensure configuration strings do not accidentally contain whitespace."""
        if isinstance(value, str):
            return value.strip()
        return value


class MetricsConfig(BaseModel):
    """Settings for the Prometheus metrics exporter."""

    enabled: bool = False
    host: str = "0.0.0.0"
    port: int = 3052
    collection_interval: int = 15


class StatusAPIConfig(BaseModel):
    """Configuration for the internal status HTTP API."""

    enabled: bool = True
    host: str = "0.0.0.0"
    port: int = 3051
    api_key: Optional[str] = None
    allow_unauthenticated: bool = False
    cache_ttl_seconds: int = 5
    push_endpoint: Optional[str] = None
    push_token: Optional[str] = None
    push_interval_seconds: int = 30
    event_endpoint: Optional[str] = None
    event_token: Optional[str] = None
    usage_endpoint: Optional[str] = None
    usage_token: Optional[str] = None
    control_start_cmd: Optional[str] = None
    control_stop_cmd: Optional[str] = None
    control_restart_cmd: Optional[str] = None
    control_reload_cmd: Optional[str] = None
    control_reload_commands_cmd: Optional[str] = None
    control_restart_frontend_cmd: Optional[str] = None


class ControlPanelAPIConfig(BaseModel):
    """Remote control-panel API integration for per-guild settings."""

    enabled: bool = False
    base_url: str = "http://127.0.0.1:3000"
    api_key: Optional[str] = None
    timeout_seconds: int = 8
    cache_ttl_seconds: int = 120


class ChaosConfig(BaseModel):
    """Chaos testing playbook configuration."""

    enabled: bool = False
    interval_minutes: int = 360
    scenarios: List[str] = ["disconnect_voice", "disconnect_node", "inject_error"]
    guild_allowlist: List[int] = []


class ScalingConfig(BaseModel):
    """Auto scaling strategy configuration for shards and Lavalink nodes."""

    enabled: bool = False
    provider: str = "nomad"
    endpoint: Optional[str] = None
    auth_token: Optional[str] = None
    interval_seconds: int = 60
    cooldown_seconds: int = 300
    target_guilds_per_shard: int = 5
    target_players_per_node: int = 150
    min_shards: int = 1
    max_shards: int = 10
    min_lavalink_nodes: int = 1
    max_lavalink_nodes: int = 5


class AnalyticsConfig(BaseModel):
    """Configuration for command analytics export."""

    enabled: bool = False
    endpoint: Optional[str] = None
    api_key: Optional[str] = None
    flush_interval_seconds: int = 30
    batch_size: int = 50
    storage_path: str = "data/command_analytics.log"
    hash_salt: str = "vectobeat"


class QueueTelemetryConfig(BaseModel):
    """Settings for queue telemetry webhooks."""

    enabled: bool = False
    endpoint: Optional[str] = None
    api_key: Optional[str] = None
    include_guild_metadata: bool = True


class AlertsConfig(BaseModel):
    """Configuration for moderator/on-call/compliance alert routing."""

    moderator_endpoint: Optional[str] = None
    incident_endpoint: Optional[str] = None
    priority_endpoint: Optional[str] = None
    compliance_endpoint: Optional[str] = None
    api_key: Optional[str] = None


class QueueSyncConfig(BaseModel):
    """Configuration for queue synchronization updates."""

    enabled: bool = False
    endpoint: Optional[str] = None
    api_key: Optional[str] = None
