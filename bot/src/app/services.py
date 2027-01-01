"""Creates every service of the bot. They start later, in ``starting.py``."""

from typing import Any

from src.configs.settings import CONFIG, EXTRA_BOT_TOKENS
from src.licensing.service import Licensing
from src.services.alert_service import AlertService
from src.services.analytics_export_service import AnalyticsExportService
from src.services.automation_audit_service import AutomationAuditService
from src.services.autoplay_service import AutoplayService
from src.services.bot_list_service import BotListService
from src.services.chaos_service import ChaosService
from src.services.comeback_service import Comeback
from src.services.command_analytics_service import CommandAnalyticsService
from src.services.command_throttle_service import CommandThrottleService
from src.services.community_service import CommunityService
from src.services.concierge_service import ConciergeService
from src.services.connections_service import Connections
from src.services.dj_permission_service import DJPermissionManager
from src.services.extra_bots import ExtraBots
from src.services.favorites_service import Favorites
from src.services.federation_service import FederationService
from src.services.initiative_service import Initiative
from src.services.karaoke_service import Karaoke
from src.services.latency_service import LatencyMonitor
from src.services.lavalink_service import LavalinkManager
from src.services.lyrics_service import LyricsService
from src.services.managed_settings_service import ManagedSettings
from src.services.member_panel_service import MemberPanelService
from src.services.metrics_service import MetricsService
from src.services.owner_note_service import OwnerNote
from src.services.playlist_service import PlaylistService
from src.services.plugin_service import PluginService
from src.services.predictive_health_service import PredictiveHealthService
from src.services.profile_service import GuildProfileManager
from src.services.queue_copilot_service import QueueCopilotService
from src.services.queue_sync_service import QueueSyncService
from src.services.queue_telemetry_service import QueueTelemetryService
from src.services.radio_service import RadioService
from src.services.regional_routing_service import RegionalRoutingService
from src.services.scale_contact_service import ScaleContactService
from src.services.scaling_service import ScalingService
from src.services.search_cache import SearchCacheService
from src.services.server_settings_service import ServerSettingsService
from src.services.session_service import SessionService
from src.services.shard_supervisor import ShardSupervisor
from src.services.status_api_service import StatusAPIService
from src.services.storage import Records
from src.services.success_pod_service import SuccessPodService
from src.services.translation_service import TranslationService
from src.services.trouble_service import Troubles
from src.services.watch_service import Watch
from src.utils.prefix_names import DEFAULT_PREFIX


def create_services(bot: Any) -> None:
    
    bot.licensing = Licensing(bot)
    bot.lavalink_manager = LavalinkManager(bot, CONFIG.lavalink_nodes)
    bot.profile_manager = GuildProfileManager()
    bot.playlist_service = PlaylistService(CONFIG.redis)
    bot.records = Records(bot.playlist_service._redis, CONFIG.control_panel_api)
    bot.autoplay_service = AutoplayService(CONFIG.redis)
    bot.lyrics_service = LyricsService()
    bot.dj_permissions = DJPermissionManager()
    # Faster gateway recovery: restart shards if latency stays above 100ms.
    # Aggressive gateway recovery: recycle shards if latency remains above ~70 ms.
    bot.shard_supervisor = ShardSupervisor(bot, latency_threshold=0.07)
    bot.metrics_service = MetricsService(bot, CONFIG.metrics)
    bot.chaos_service = ChaosService(bot, CONFIG.chaos)
    bot.scaling_service = ScalingService(bot, CONFIG.scaling)
    bot.analytics_service = CommandAnalyticsService(CONFIG.analytics)
    bot.server_settings = ServerSettingsService(CONFIG.control_panel_api, default_prefix=DEFAULT_PREFIX)
    bot.automation_audit = AutomationAuditService(CONFIG.control_panel_api, bot.server_settings)
    bot.success_pod = SuccessPodService(CONFIG.control_panel_api)
    bot.concierge = ConciergeService(CONFIG.control_panel_api)
    bot.regional_routing = RegionalRoutingService(bot, bot.server_settings, bot.lavalink_manager)
    bot.scale_contacts = ScaleContactService(CONFIG.control_panel_api)
    bot.plugin_service = PluginService(bot.server_settings)
    bot.federation_service = FederationService(bot, CONFIG.control_panel_api)
    bot.predictive_health = PredictiveHealthService(bot)
    bot.command_throttle = CommandThrottleService(bot.server_settings)
    bot.analytics_export = AnalyticsExportService(bot.server_settings, profile_manager=bot.profile_manager)
    bot.queue_telemetry = QueueTelemetryService(CONFIG.queue_telemetry, bot.server_settings)
    bot.alerts = AlertService(CONFIG.alerts, bot.server_settings, bot.queue_telemetry)
    bot.queue_copilot = QueueCopilotService(bot.server_settings)
    bot.search_cache = SearchCacheService(CONFIG.cache)
    # Sample more frequently to keep gateway latency fresher.
    bot.latency_monitor = LatencyMonitor(bot, sample_interval=2.0, max_samples=60)
    bot.panel = MemberPanelService(bot)
    bot.status_api = StatusAPIService(bot, CONFIG.status_api)
    bot.queue_sync = QueueSyncService(CONFIG.queue_sync, bot.server_settings)
    bot.bot_list = BotListService(bot, CONFIG.bot_list)
    bot.favorites = Favorites(bot)
    bot.community = CommunityService(bot, CONFIG.community, CONFIG.control_panel_api)
    bot.translations = TranslationService(bot)
    bot.watch = Watch(bot)
    bot.managed_settings = ManagedSettings(bot, CONFIG.control_panel_api)
    bot.connections = Connections(bot, CONFIG.control_panel_api)
    bot.radio = RadioService()
    bot.karaoke = Karaoke(bot)
    bot.session = SessionService(bot)
    bot.troubles = Troubles(bot)
    bot.comeback = Comeback(bot)
    bot.initiative = Initiative(bot)
    bot.owner_note = OwnerNote(bot)
    bot.extras = ExtraBots(bot, EXTRA_BOT_TOKENS, CONFIG.lavalink_nodes)
