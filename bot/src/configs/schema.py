"""Typed configuration models used throughout the project."""

from typing import Dict, Any, Optional, List

from pydantic import BaseModel

from src.configs.sections.core import (
    AutoplayConfig, BotConfig, BotListConfig, CommunityConfig, CrossfadeConfig, FeaturesConfig, LimitsConfig,
    SensitiveCommandConfig, SpotifyConfig, ThemeConfig,
)
from src.configs.sections.services import (
    AlertsConfig, AnalyticsConfig, ChaosConfig, ControlPanelAPIConfig, LavalinkConfig, MetricsConfig,
    QueueSyncConfig, QueueTelemetryConfig, ScalingConfig, StatusAPIConfig,
)
from src.configs.sections.storage import CacheConfig, RedisConfig, SearchLimitsConfig


class AppConfig(BaseModel):
    """Root configuration container loaded from ``config.yml`` and ``.env``."""

    bot: BotConfig = BotConfig()
    theme: ThemeConfig = ThemeConfig()
    branding: Dict[str, Any] = {}
    lavalink: LavalinkConfig = LavalinkConfig()
    lavalink_nodes: List[LavalinkConfig] = []
    spotify: Optional[SpotifyConfig] = None
    limits: LimitsConfig = LimitsConfig()
    features: FeaturesConfig = FeaturesConfig()
    autoplay: AutoplayConfig = AutoplayConfig()
    crossfade: CrossfadeConfig = CrossfadeConfig()
    redis: RedisConfig = RedisConfig()
    metrics: MetricsConfig = MetricsConfig()
    status_api: StatusAPIConfig = StatusAPIConfig()
    chaos: ChaosConfig = ChaosConfig()
    scaling: ScalingConfig = ScalingConfig()
    analytics: AnalyticsConfig = AnalyticsConfig()
    queue_telemetry: QueueTelemetryConfig = QueueTelemetryConfig()
    alerts: AlertsConfig = AlertsConfig()
    cache: CacheConfig = CacheConfig()
    search_limits: SearchLimitsConfig = SearchLimitsConfig()
    control_panel_api: ControlPanelAPIConfig = ControlPanelAPIConfig()
    queue_sync: QueueSyncConfig = QueueSyncConfig()
    bot_list: BotListConfig = BotListConfig()
    community: CommunityConfig = CommunityConfig()
    security: SensitiveCommandConfig = SensitiveCommandConfig()
