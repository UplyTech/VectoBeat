"""Application bootstrap for the VectoBeat Discord bot.

This module wires together configuration, logging, Lavalink connectivity and
dynamic extension loading so the bot can be launched with a single call to
``python -m src.main``.  The module intentionally keeps side effects in the
``setup_hook`` lifecycle to make the import safe for testing.
"""

import hashlib
import json
import logging
import os
import signal
from typing import Any, Awaitable, Callable, List, Optional, Union, cast

import asyncio
import math
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    import lavalink

import discord
from discord import app_commands
from discord.ext import commands

from src.configs.settings import CONFIG, DISCORD_TOKEN, EXTRA_BOT_TOKENS, VERSION
from src.services.health_service import HealthState
from src.services.autoplay_service import AutoplayService
from src.services.dj_permission_service import DJPermissionManager
from src.services.chaos_service import ChaosService
from src.services.command_analytics_service import CommandAnalyticsService
from src.services.command_throttle_service import CommandThrottleService
from src.services.analytics_export_service import AnalyticsExportService
from src.services.lavalink_service import LavalinkManager, MusicClient
from src.services.lyrics_service import LyricsService
from src.services.metrics_service import MetricsService
from src.services.member_panel_service import MemberPanelService
from src.services.playlist_service import PlaylistService
from src.services.profile_service import GuildProfileManager
from src.services.queue_telemetry_service import QueueTelemetryService
from src.services.alert_service import AlertService
from src.services.latency_service import LatencyMonitor
from src.services.search_cache import SearchCacheService
from src.services.status_api_service import StatusAPIService
from src.services.queue_sync_service import QueueSyncService
from src.services.queue_copilot_service import QueueCopilotService
from src.services.scaling_service import ScalingService
from src.services.server_settings_service import PanelParitySnapshot, ServerSettingsService
from src.services.shard_supervisor import ShardSupervisor
from src.services.automation_audit_service import AutomationAuditService
from src.services.success_pod_service import SuccessPodService
from src.services.concierge_service import ConciergeService
from src.services.scale_contact_service import ScaleContactService
from src.services.regional_routing_service import RegionalRoutingService
from src.services.federation_service import FederationService
from src.services.predictive_health_service import PredictiveHealthService
from src.services.plugin_service import PluginService
from src.services.bot_list_service import BotListService
from src.services import seats
from src.services.managed_settings_service import ManagedSettings
from src.services.owner_note_service import OwnerNote
from src.services.comeback_service import Comeback
from src.services.community_service import CommunityService
from src.services.connections_service import Connections
from src.services.extra_bots import ExtraBots
from src.services.favorites_service import Favorites
from src.services.initiative_service import Initiative
from src.services.karaoke_service import Karaoke
from src.services.radio_service import RadioService
from src.services.session_service import SessionService
from src.services.storage import Records
from src.services.translation_service import TranslationService
from src.services.watch_service import Watch
from src.services.trouble_service import Troubles
from src.utils.logger import setup_logging
from src.utils.embeds import set_branding_resolver
from src.utils.error_report import start_error_reports
from src.utils.i18n import CommandTranslator, learn_commands, use_names
from src.utils import command_names
from src.utils.plan_capabilities import load_plan_capabilities_async
from src.utils.prefix import DEFAULT_PREFIX

INTENTS = discord.Intents.default()
INTENTS.guilds = True
INTENTS.voice_states = True
INTENTS.members = CONFIG.bot.intents.members
# Only for commands as a chat message. Without it the slash commands work as usual.
INTENTS.message_content = CONFIG.bot.intents.message_content
# Only for rules that begin with a game, see services/rules_service.py. Off unless BOT_PRESENCES is set.
INTENTS.presences = CONFIG.bot.intents.presences
MEMBER_CACHE_FLAGS = discord.MemberCacheFlags.none()


# Commands that come along to a voice channel. The others go to the bot that is already there.
STARTING = frozenset(("play", "connect", "mood", "radio", "playfile", "quiz start"))


class SeatedTree(app_commands.CommandTree[Any]):
    """Chooses the bot for a command before it runs, see services/seats.py."""

    async def interaction_check(self, interaction: discord.Interaction, /) -> bool:
        name = getattr(interaction.command, "qualified_name", "")
        seats.choose(interaction.client, interaction, starting=name in STARTING)
        return True


class VectoBeat(commands.AutoShardedBot):
    """Main bot implementation.

    ``AutoShardedBot`` is used so that the bot can scale automatically when the
    guild count grows.  The class adds a Lavalink manager, structured cleanup
    hooks and eager cog loading.
    """

    # These belong to the bot that plays: VectoBeat itself or a further one.
    lavalink: MusicClient = cast(Any, seats.Seated())
    lavalink_manager: LavalinkManager = cast(Any, seats.Seated())
    session: SessionService = cast(Any, seats.Seated())
    troubles: Troubles = cast(Any, seats.Seated())
    comeback: Comeback = cast(Any, seats.Seated())

    def __init__(self, override_shard_count: Optional[int] = None):
        super().__init__(
            command_prefix=commands.when_mentioned,
            intents=INTENTS,
            help_command=None,
            shard_count=override_shard_count or CONFIG.bot.shard_count,
            shard_ids=CONFIG.bot.shard_ids,  # type: ignore[arg-type]
            chunk_guilds_at_startup=False,
            member_cache_flags=MEMBER_CACHE_FLAGS,
            # Titles and names come from strangers. In Components V2 an "@everyone" in them would ring everywhere.
            allowed_mentions=discord.AllowedMentions.none(),
            max_messages=None,  # What people write is not kept, not even in memory.
            enable_raw_presences=INTENTS.presences,
            tree_cls=SeatedTree,
        )
        self.logger: Optional[logging.Logger] = None
        self._cleanup_tasks: List[Union[Callable[[], Awaitable[None]], Awaitable[None]]] = []

        bot_cast = cast(commands.Bot, self)

        self.lavalink_manager = LavalinkManager(bot_cast, CONFIG.lavalink_nodes)
        self.profile_manager = GuildProfileManager()
        self.playlist_service = PlaylistService(CONFIG.redis)
        self.records = Records(self.playlist_service._redis, CONFIG.control_panel_api)
        self.autoplay_service = AutoplayService(CONFIG.redis)
        self.lyrics_service = LyricsService()
        self.dj_permissions = DJPermissionManager()
        # Faster gateway recovery: restart shards if latency stays above 100ms.
        # Aggressive gateway recovery: recycle shards if latency remains above ~70 ms.
        self.shard_supervisor = ShardSupervisor(bot_cast, latency_threshold=0.07)
        self.metrics_service = MetricsService(bot_cast, CONFIG.metrics)
        self.chaos_service = ChaosService(bot_cast, CONFIG.chaos)
        self.scaling_service = ScalingService(bot_cast, CONFIG.scaling)
        self.analytics_service = CommandAnalyticsService(CONFIG.analytics)
        self.server_settings = ServerSettingsService(CONFIG.control_panel_api, default_prefix=DEFAULT_PREFIX)
        self.automation_audit = AutomationAuditService(CONFIG.control_panel_api, self.server_settings)
        self.success_pod = SuccessPodService(CONFIG.control_panel_api)
        self.concierge = ConciergeService(CONFIG.control_panel_api)
        self.regional_routing = RegionalRoutingService(bot_cast, self.server_settings, self.lavalink_manager)
        self.scale_contacts = ScaleContactService(CONFIG.control_panel_api)
        self.plugin_service = PluginService(self.server_settings)
        self.federation_service = FederationService(bot_cast, CONFIG.control_panel_api)
        self.predictive_health = PredictiveHealthService(bot_cast)
        self.command_throttle = CommandThrottleService(self.server_settings)
        self.analytics_export = AnalyticsExportService(self.server_settings, profile_manager=self.profile_manager)
        self.queue_telemetry = QueueTelemetryService(CONFIG.queue_telemetry, self.server_settings)
        self.alerts = AlertService(CONFIG.alerts, self.server_settings, self.queue_telemetry)
        self.queue_copilot = QueueCopilotService(self.server_settings)
        self.search_cache = SearchCacheService(CONFIG.cache)
        # Sample more frequently to keep gateway latency fresher.
        self.latency_monitor = LatencyMonitor(bot_cast, sample_interval=2.0, max_samples=60)
        self.panel = MemberPanelService(self)
        self.status_api = StatusAPIService(bot_cast, CONFIG.status_api)
        self.queue_sync = QueueSyncService(CONFIG.queue_sync, self.server_settings)
        self.bot_list = BotListService(self, CONFIG.bot_list)
        self.favorites = Favorites(self)
        self.community = CommunityService(self, CONFIG.community, CONFIG.control_panel_api)
        self.translations = TranslationService(self)
        self.watch = Watch(self)
        self.managed_settings = ManagedSettings(self, CONFIG.control_panel_api)
        self.connections = Connections(self, CONFIG.control_panel_api)
        self.radio = RadioService()
        self.karaoke = Karaoke(self)
        self.session = SessionService(self)
        self.troubles = Troubles(self)
        self.comeback = Comeback(self)
        self.initiative = Initiative(self)
        self.owner_note = OwnerNote(self)
        self.extras = ExtraBots(self, EXTRA_BOT_TOKENS, CONFIG.lavalink_nodes)
        self._entrypoint_payloads: List[dict] = []
        # What Discord got last, see texts_changed().
        self._commands_sent: Optional[str] = None
        self._panel_parity_task: Optional[asyncio.Task] = None
        # Persist uptime on shutdown
        self.add_cleanup_task(HealthState.persist_async)

    async def on_message(self, _message: discord.Message) -> None:
        """Leave out the text commands of discord.py. ``events/prefix_events.py`` reads chat messages."""

    def add_cleanup_task(self, task: Union[Callable[[], Awaitable[None]], Awaitable[None]]) -> None:
        """Register an async callable that should run before the bot shuts down."""
        self._cleanup_tasks.append(task)

    async def close(self):
        """Run registered cleanup tasks and gracefully stop Lavalink."""
        if self._panel_parity_task:
            self._panel_parity_task.cancel()
            try:
                await self._panel_parity_task
            except asyncio.CancelledError:
                pass
            self._panel_parity_task = None
        if hasattr(self, "extras"):
            await self.extras.close()
        if hasattr(self, "comeback"):  # before anything else, the songs are still playing now
            await self.comeback.close()
        for task in self._cleanup_tasks:
            try:
                if callable(task):
                    await task()
                else:
                    await task
            except Exception as e:
                if self.logger:
                    self.logger.error("Error during cleanup: %s", e)

        if hasattr(self, "managed_settings"):
            await self.managed_settings.close()
        if hasattr(self, "translations"):
            await self.translations.close()
        if hasattr(self, "watch"):
            await self.watch.close()
        if hasattr(self, "owner_note"):
            await self.owner_note.close()
        if hasattr(self, "community"):
            await self.community.close()
        if hasattr(self, "connections"):
            await self.connections.close()
        if hasattr(self, "troubles"):
            self.troubles.close()
        if hasattr(self, "session"):
            await self.session.close()
        if hasattr(self, "radio"):
            await self.radio.close()
        if hasattr(self, "karaoke"):
            self.karaoke.close()

        if hasattr(self, "lavalink_manager"):
            await self.lavalink_manager.close()

        if hasattr(self, "profile_manager"):
            await self.profile_manager.save()

        if hasattr(self, "panel"):
            await self.panel.close()

        if hasattr(self, "records"):
            await self.records.close()
        if hasattr(self, "playlist_service"):
            await self.playlist_service.close()

        if hasattr(self, "autoplay_service"):
            await self.autoplay_service.close()

        if hasattr(self, "lyrics_service"):
            await self.lyrics_service.close()

        if hasattr(self, "shard_supervisor"):
            await self.shard_supervisor.close()

        if hasattr(self, "metrics_service"):
            await self.metrics_service.close()
        if hasattr(self, "latency_monitor"):
            await self.latency_monitor.close()

        if hasattr(self, "chaos_service"):
            await self.chaos_service.close()

        if hasattr(self, "scaling_service"):
            await self.scaling_service.close()

        if hasattr(self, "analytics_service"):
            await self.analytics_service.close()

        if hasattr(self, "queue_telemetry"):
            await self.queue_telemetry.close()
        if hasattr(self, "alerts"):
            await self.alerts.close()
        if hasattr(self, "analytics_export"):
            await self.analytics_export.close()
        if hasattr(self, "queue_sync"):
            await self.queue_sync.close()
        if hasattr(self, "automation_audit"):
            await self.automation_audit.close()
        if hasattr(self, "success_pod"):
            await self.success_pod.close()
        if hasattr(self, "concierge"):
            await self.concierge.close()
        if hasattr(self, "regional_routing"):
            await self.regional_routing.close()
        if hasattr(self, "scale_contacts"):
            await self.scale_contacts.close()
        if hasattr(self, "federation_service"):
            await self.federation_service.close()
        if hasattr(self, "predictive_health"):
            await self.predictive_health.close()
        if hasattr(self, "bot_list"):
            await self.bot_list.close()

        if hasattr(self, "status_api"):
            await self.status_api.close()
        if hasattr(self, "server_settings"):
            await self.server_settings.close()

        if hasattr(self, "search_cache"):
            self.search_cache = None

        for vc in list(self.voice_clients):
            try:
                await vc.disconnect(force=True)
            except Exception as e:
                if self.logger:
                    self.logger.error("Error disconnecting voice client: %s", e)

        await super().close()

    async def setup_hook(self):
        """Configure logging, initialise Lavalink and load extensions."""
        setup_logging()

        self.logger = logging.getLogger("VectoBeat")
        self.logger.info("Initializing VectoBeat v%s...", VERSION)
        start_error_reports(VERSION)
        if not self.intents.message_content:
            self.logger.warning(
                "Only slash commands work: BOT_MESSAGE_CONTENT is off, or the Message Content Intent "
                "is not allowed in the Discord Developer Portal."
            )

        # Before anything reads from Redis.
        try:
            await self.playlist_service._redis.prepare()
        except Exception as exc:
            self.logger.warning("Redis is not reachable: %s", type(exc).__name__)
        await self.records.start()

        # Without this, the language and the other settings of a server are lost on a restart.
        await self.profile_manager.start()
        await self.tree.set_translator(CommandTranslator())

        await self.lavalink_manager.connect()
        self.lavalink.rescue = self.troubles.rescue
        self.lavalink.elsewhere, self.lavalink.left_out = self.troubles.elsewhere, self.troubles.left_out
        self.playlist_service.logger = self.logger
        try:
            await self.playlist_service.ping()
        except Exception:
            if self.logger:
                self.logger.warning("Redis playlist backend is unreachable; playlist commands may fail.")
        self.autoplay_service.logger = self.logger
        try:
            await self.autoplay_service.ping()
        except Exception:
            if self.logger:
                self.logger.warning("Redis autoplay backend is unreachable; autoplay recommendations may fail.")
        self.lyrics_service.logger = logging.getLogger("VectoBeat.Lyrics")
        await self.shard_supervisor.start()
        await self.metrics_service.start()
        await self.chaos_service.start()
        await self.scaling_service.start()
        await self.analytics_service.start()
        await self.server_settings.start()
        await self.regional_routing.start()
        await self.automation_audit.start()
        await self.success_pod.start()
        await self.concierge.start()
        await self.federation_service.start()
        await self.scale_contacts.start()
        await self.predictive_health.start()
        set_branding_resolver(self.server_settings.branding_snapshot)
        await self.alerts.start()
        await self.analytics_export.start()
        await self.queue_telemetry.start()
        await self.queue_sync.start()
        await self.status_api.start()
        await self.panel.start()
        await self.bot_list.start()
        await self.community.start()
        await self.translations.start()
        await self.watch.start()
        await self.managed_settings.start()
        await self.connections.start()
        await self.comeback.start()
        await self.owner_note.start()
        await self.dj_permissions.start()
        # search_cache is synchronous; no start required
        await self.latency_monitor.start()
        await HealthState.load_async()
        await load_plan_capabilities_async()

        if self._panel_parity_task:
            self._panel_parity_task.cancel()
        self._panel_parity_task = self.loop.create_task(self._validate_panel_parity_on_startup())

        # Load all cogs dynamically
        for pkg in ("events", "commands"):
            folder = os.path.join(os.path.dirname(__file__), pkg)
            for file in os.listdir(folder):
                if file.endswith(".py") and not file.startswith("__"):
                    ext = f"src.{pkg}.{file[:-3]}"
                    await self.load_extension(ext)
                    self.logger.info("Loaded extension: %s", ext)

        await self.extras.start()

        learn_commands(self.tree)
        if CONFIG.bot.sync_commands_on_start:
            await self.translations.first(5.0)
            await self._sync_application_commands()

    async def _commands_mark(self) -> str:
        """Changes with every name and text of the slash commands in any language."""
        settings: Any = self.get_cog("SettingsCommands")
        if settings:
            settings.offer_languages()
        payload = [await command.get_translated_payload(self.tree, cast(Any, self.tree.translator)) for command in self.tree._get_all_commands()]
        return hashlib.sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()

    async def texts_changed(self) -> None:
        """New translations were accepted. The commands go to Discord again only if one of their texts is new."""
        if self._commands_sent is None:
            return
        names = use_names(True)
        if await self._commands_mark() == self._commands_sent:
            use_names(names)
            return
        await self._sync_application_commands()

    async def _sync_application_commands(self) -> None:
        """Register the slash commands. If Discord refuses the translated names, they go there in English."""
        if not self.logger:
            self.logger = logging.getLogger("VectoBeat")
        learn_commands(self.tree)
        use_names(True)
        self._commands_sent = await self._commands_mark()
        try:
            await self._send_commands()
        except discord.HTTPException as exc:
            if exc.status != 400:
                raise
            self.logger.error("Discord refuses the translated command names, they stay English: %s", exc)
            use_names(False)
            await self._send_commands()

    async def _send_commands(self) -> None:
        """Safely sync slash commands while preserving required entry-point commands."""
        assert self.logger is not None

        if self._entrypoint_payloads:
            await self._sync_preserving_entry_points(use_cached=True)
            return

        try:
            command_names.remember_numbers(await self.tree.sync())
            self.logger.info("Slash commands synced.")
            await self.bot_list.sync_commands()
            return
        except discord.HTTPException as exc:
            if exc.status == 400 and exc.code == 50240:
                await self._sync_preserving_entry_points()
                return
            raise

    async def _get_preserved_entry_commands(self, commands: list[discord.app_commands.Command | discord.app_commands.Group], use_cached: bool) -> tuple[List[dict], List[str]]:
        if use_cached and self._entrypoint_payloads:
            preserved_payloads = list(self._entrypoint_payloads)
            preserved_names = [item.get("name", "unknown") for item in preserved_payloads]
            return preserved_payloads, preserved_names

        existing = await self.tree.fetch_commands()
        local_keys = {self._command_signature(command) for command in commands}
        preserved_payloads = []
        preserved_names = []

        for remote in existing:
            key = self._command_signature(remote)
            if key not in local_keys:
                data = remote.to_dict()
                preserved_payloads.append(data)  # type: ignore[arg-type]
                preserved_names.append(remote.name)

        self._entrypoint_payloads = preserved_payloads
        return preserved_payloads, preserved_names

    async def _sync_preserving_entry_points(self, *, use_cached: bool = False) -> None:
        """Include remote-only entry commands so Discord does not reject bulk updates."""
        assert self.application_id is not None
        translator = self.tree.translator
        commands = self.tree._get_all_commands()
        if translator:
            payload = [await command.get_translated_payload(self.tree, translator) for command in commands]
        else:
            payload = [command.to_dict(self.tree) for command in commands]

        preserved_payloads, preserved_names = await self._get_preserved_entry_commands(commands, use_cached)
        payload.extend(preserved_payloads)

        if preserved_names and self.logger:
            self.logger.warning(
                "Preserving remote entry-point commands during sync: %s", ", ".join(sorted(set(preserved_names)))
            )
        elif not preserved_payloads and self.logger:
            self.logger.warning("Entry-point sync error detected but no remote commands were found to preserve.")

        for command_payload in payload:
            command_payload.pop("integration_types", None)
            command_payload.pop("contexts", None)

        await self.tree._http.bulk_upsert_global_commands(self.application_id, payload=payload)
        if self.logger:
            self.logger.info(
                "Slash commands synced (%s preserved entry commands).",
                len(preserved_payloads),
            )
        await self.bot_list.sync_commands()

    async def _validate_panel_parity_on_startup(self) -> None:
        """Fetch control-panel settings for every guild and ensure we enforce them."""
        if not getattr(self, "server_settings", None) or not self.server_settings.enabled:
            return
        await self.wait_until_ready()
        guilds = list(self.guilds or [])
        if not guilds:
            return
        if self.logger:
            self.logger.info("Validating control-panel parity for %s guilds...", len(guilds))
        adjustments = 0
        for guild in guilds:
            try:
                snapshot = await self.server_settings.parity_snapshot(guild.id)
            except Exception as exc:
                if self.logger:
                    self.logger.warning("Unable to validate panel controls for guild %s: %s", guild.id, exc)
                continue
            if self.logger and self._log_panel_parity(guild, snapshot):
                adjustments += 1
            if hasattr(self, "regional_routing"):
                try:
                    await self.regional_routing.reconcile_guild(guild.id)
                except Exception as exc:  # pragma: no cover - defensive logging
                    if self.logger:
                        self.logger.debug("Routing reconcile failed for guild %s during startup: %s", guild.id, exc)
        if self.logger:
            self.logger.info(
                "Panel control validation finished for %s guilds (%s adjustments).",
                len(guilds),
                adjustments,
            )

    def _log_panel_parity(self, guild: discord.Guild, snapshot: PanelParitySnapshot) -> bool:
        """Log parity state for ``guild`` and return True if adjustments were required."""
        if not self.logger:
            return False
        adjusted = False
        if snapshot.plan_queue_cap is not None and snapshot.raw_queue_limit > snapshot.plan_queue_cap:
            adjusted = True
            self.logger.warning(
                "Guild %s (%s) requested queue cap %s above plan cap %s; enforcing %s.",
                guild.name,
                guild.id,
                snapshot.raw_queue_limit,
                snapshot.plan_queue_cap,
                snapshot.effective_queue_limit,
            )
        if snapshot.raw_region not in snapshot.allowed_regions:
            adjusted = True
            self.logger.warning(
                "Guild %s (%s) requested Lavalink region '%s' outside %s; using '%s'.",
                guild.name,
                guild.id,
                snapshot.raw_region,
                ", ".join(snapshot.allowed_regions),
                snapshot.effective_region,
            )
        if snapshot.raw_automation_mode != snapshot.automation_mode:
            adjusted = True
            self.logger.warning(
                "Guild %s (%s) requested automation '%s' but plan allows '%s'; clamped to '%s'.",
                guild.name,
                guild.id,
                snapshot.raw_automation_mode,
                snapshot.allowed_automation_mode,
                snapshot.automation_mode,
            )

        queue_summary = (
            "unlimited"
            if snapshot.plan_queue_cap is None
            else f"{snapshot.effective_queue_limit:,}"
        )
        self.logger.info(
            "Panel parity ok for %s (%s): queue=%s automation=%s region=%s branding=%s prefix=%s",
            guild.name,
            snapshot.tier.capitalize(),
            queue_summary,
            snapshot.automation_mode,
            snapshot.effective_region,
            snapshot.branding_accent,
            snapshot.prefix,
        )
        return adjusted

    @staticmethod
    def _command_signature(command: Any) -> tuple[str, int]:
        name = getattr(command, "name", "unnamed")
        raw_type = getattr(command, "type", None)
        if isinstance(raw_type, discord.AppCommandType):
            type_value = int(raw_type.value)
        elif isinstance(raw_type, int):
            type_value = int(raw_type)
        else:
            type_value = 1  # default to slash command
        return str(name), type_value


async def _granted(http: Any) -> discord.ApplicationFlags:
    """Ask Discord which privileged intents the bot has.

    Discord refuses the connection of a bot that wants one without permission. If the
    question fails, the answer is none, so that the bot starts in any case.
    """
    try:
        info = await http.application_info()
        return discord.ApplicationFlags._from_value(int(info.get("flags") or 0))
    except Exception as exc:
        logging.getLogger("VectoBeat").warning("Could not check the privileged intents: %r", exc)
        return discord.ApplicationFlags._from_value(0)


async def may_read_messages(http: Any) -> bool:
    """Return whether the bot has the Message Content Intent."""
    flags = await _granted(http)
    return flags.gateway_message_content or flags.gateway_message_content_limited


async def may_see_games(http: Any) -> bool:
    """Return whether the bot has the Presence Intent."""
    flags = await _granted(http)
    return flags.gateway_presence or flags.gateway_presence_limited


async def _fetch_exact_guild_count_and_run(token: str) -> None:
    import logging
    from discord.http import HTTPClient, Route
    http = HTTPClient(loop=asyncio.get_running_loop())

    logging.getLogger("discord").info("Querying global guild count to calculate exactly 5 shards/guild...")
    try:
        await http.static_login(token)
        # We fetch the first 1 response to get the exact count, or loop through if >200
        # Discord returns a list of user guilds. For a bot, /users/@me/guilds
        guilds = []
        after = None
        while True:
            params = {"limit": 200}
            if after:
                params["after"] = after
            resp = await http.request(Route("GET", "/users/@me/guilds"), params=params)
            guilds.extend(resp)
            if len(resp) < 200:
                break
            after = resp[-1]["id"]

        guild_count = len(guilds)
        shard_count = math.ceil(guild_count / 5.0) if guild_count > 0 else 1
        logging.getLogger("discord").info("Bot is in %d guilds. Enforcing exactly %d shards.", guild_count, shard_count)
    except Exception as exc:
        logging.getLogger("discord").error("Failed to query guild count from Discord API. Defaulting to 1 shard. %s", exc)
        shard_count = 1

    try:
        INTENTS.message_content = INTENTS.message_content and await may_read_messages(http)
        INTENTS.presences = INTENTS.presences and await may_see_games(http)
    finally:
        await http.close()

    # Run the bot with the precise 5-guild shard count.
    bot_instance = VectoBeat(override_shard_count=shard_count)
    # Docker stops the bot with this signal. Without an answer to it nothing would be saved.
    stopping: List[asyncio.Task[None]] = []
    try:
        asyncio.get_running_loop().add_signal_handler(
            signal.SIGTERM, lambda: stopping or stopping.append(asyncio.create_task(bot_instance.close())))
    except NotImplementedError:  # Windows
        pass
    await bot_instance.start(token)
    if stopping:
        await stopping[0]

if __name__ == "__main__":
    asyncio.run(_fetch_exact_guild_count_and_run(DISCORD_TOKEN))
