"""Abstractions for managing Lavalink connectivity and Discord voice sessions."""

from __future__ import annotations

import asyncio
import logging
import random
import time
from collections import defaultdict
from collections.abc import Awaitable, Callable, Sequence
from typing import Any

from aiohttp import ClientConnectorError, ClientResponseError, ContentTypeError
import discord
import lavalink
from lavalink.errors import AuthenticationError
from lavalink.events import TrackEndEvent, TrackExceptionEvent, TrackStartEvent, TrackStuckEvent
from lavalink.common import MISSING
from lavalink.server import EndReason, LoadResult, LoadType

from src.configs.schema import LavalinkConfig
from src.services import seats
from src.utils import addresses, youtube


STARTING_SECONDS = 5.0
# So many songs in a row are looked up at another service before the queue waits.
LOOKUPS = 5


def is_greeting(track: Any) -> bool:
    """Return whether this is the short song for somebody who has just come in, see greeting_service.py."""
    return (getattr(track, "extra", None) or {}).get("greeting") is True


class MusicClient(lavalink.Client["VectoPlayer"]):
    """Lavalink client that can hand a song that broke off to somebody who finds a replacement."""

    def __init__(self, user_id: int) -> None:
        super().__init__(user_id, player=VectoPlayer)
        self.rescue: Callable[[Any, Any], bool] | None = None
        # Finds a song at a service other than YouTube, and says when there is none.
        self.elsewhere: Callable[[Any, Any], Awaitable[Any]] | None = None
        self.left_out: Callable[[Any, Any], Awaitable[None]] | None = None
        # The further bot these players belong to, see seats.py.
        self.seat: Any = None

    async def get_tracks(self, query: str, node: lavalink.Node | None = None, check_local: bool = False) -> LoadResult:
        """Search and open links. While YouTube is switched off, nothing is asked there and nothing from there comes back."""
        if addresses.is_link(query) and not await addresses.leads_outside(query):
            return LoadResult.empty()
        if youtube.youtube_enabled():
            return await super().get_tracks(query, node, check_local)
        if youtube.is_youtube_link(query):
            return LoadResult.empty()
        result = await super().get_tracks(youtube.elsewhere(query), node, check_local)
        kept = [track for track in result.tracks if not youtube.from_youtube(track)]
        if len(kept) == len(result.tracks):
            return result
        return LoadResult(result.load_type if kept else LoadType.EMPTY, kept, result.playlist_info, result.plugin_info)

    def _dispatch_event(self, event: lavalink.Event) -> None:
        """Leave out greetings: they are not in the history, not counted and not shown anywhere."""
        if isinstance(event, (TrackStartEvent, TrackEndEvent, TrackExceptionEvent, TrackStuckEvent)) and is_greeting(event.track):
            return
        with seats.acting(self.seat):
            super()._dispatch_event(event)


class VectoPlayer(lavalink.DefaultPlayer):
    """Custom Lavalink player that stores guild metadata."""

    __slots__ = ("text_channel_id", "_asked_at")

    def __init__(self, guild_id: int, node: lavalink.Node) -> None:
        super().__init__(guild_id, node)
        self.text_channel_id: int | None = None
        self._asked_at = 0.0

    @property
    def starting(self) -> bool:
        """Return whether a song was sent to Lavalink a moment ago. ``current`` changes only once it has confirmed that."""
        return self._next is not None and time.monotonic() - self._asked_at < STARTING_SECONDS

    @property
    def greeting(self) -> bool:
        """Return whether a greeting is playing or about to."""
        return is_greeting(self.current) or is_greeting(self._next)

    async def greet(self, track: Any, start: int, length: int) -> None:
        """Play a part of ``track``, then go on with what was playing before."""
        track.extra["greeting"] = True
        if self.current is not None:
            self.store("interrupted", (self.current, 0 if self.current.is_stream else int(self.position or 0)))
            # On repeat the player would put the interrupted song into the queue.
            self.current = None
        length = min(length, int(track.duration) - start)
        await self.play(track, start_time=start, end_time=start + length)

    async def _after_greeting(self) -> None:
        song, position = self.fetch("interrupted") or (None, 0)
        self.store("interrupted", None)
        self.current = None
        if song is not None:
            song.extra["continues"] = True
            if 0 < position < song.duration:
                await self.play(song, start_time=position)
            else:
                await self.play(song)
        elif self.queue:
            await self.play()

    async def stop(self) -> None:
        self.store("interrupted", None)
        await super().stop()

    async def play_track(self, track: Any, start_time: Any = MISSING, end_time: Any = MISSING, *arguments: Any, **options: Any) -> Any:
        self._asked_at = time.monotonic()
        if youtube.needs_replacement(track):
            return await self._play_elsewhere(track, start_time, end_time, *arguments, **options)
        return await super().play_track(track, start_time, end_time, *arguments, **options)

    async def _play_elsewhere(self, track: Any, start_time: Any, end_time: Any, *arguments: Any, **options: Any) -> Any:
        """YouTube is switched off: play the same song from another service, or else the next one."""
        find = getattr(self.client, "elsewhere", None)
        for _ in range(LOOKUPS):
            other = await find(self, track) if find else None
            if other is not None:
                other.requester = track.requester
                other.extra.update(track.extra)
                begin = start_time if start_time is not MISSING and start_time < other.duration else MISSING
                end = min(end_time, other.duration) if end_time is not MISSING else MISSING
                self._last_position = 0 if begin is MISSING else begin
                self._asked_at = time.monotonic()
                return await super().play_track(other, begin, end, *arguments, **options)
            if is_greeting(track):
                await self._after_greeting()
                return None
            if self.fetch("quiz"):
                break
            if tell := getattr(self.client, "left_out", None):
                await tell(self, track)
            if not self.queue:
                break
            track = self.queue.pop(random.randrange(len(self.queue)) if self.shuffle else 0)  # NOSONAR: not a secret
            start_time = end_time = MISSING
            self._last_position = 0
            if not youtube.needs_replacement(track):
                self._asked_at = time.monotonic()
                return await super().play_track(track, start_time, end_time, *arguments, **options)
        await self.stop()
        if not self.queue and not self.fetch("quiz"):
            self.client._dispatch_event(lavalink.QueueEndEvent(self))
        return None

    async def handle_event(self, event: lavalink.Event) -> None:
        """Play the next song at the end of one. A song that broke off is replaced if possible."""
        with seats.acting(getattr(self.client, "seat", None)):
            await self._handle_event(event)

    async def _handle_event(self, event: lavalink.Event) -> None:
        ended = isinstance(event, TrackEndEvent)
        if isinstance(event, (TrackEndEvent, TrackStuckEvent)) and is_greeting(event.track):
            if not ended or event.reason.may_start_next():
                await self._after_greeting()
            return
        if isinstance(event, TrackStuckEvent) or (ended and event.reason is EndReason.LOAD_FAILED):
            rescue = getattr(self.client, "rescue", None)
            if event.track is not None and rescue and rescue(self, event.track):
                return
        elif ended and event.track is not None and event.reason is EndReason.FINISHED:
            for note in ("continues", "tried", "first", "place"):
                event.track.extra.pop(note, None)
            self.store("failures", 0)
        await super().handle_event(event)

    async def skip(self) -> None:
        """Play the next song. With a song on repeat, ``play`` alone would start the same one again."""
        if self.greeting:  # nobody wants to lose the song behind it
            await self._after_greeting()
            return
        if self.loop != self.LOOP_SINGLE:
            await super().skip()
            return
        self.loop = self.LOOP_NONE
        try:
            await super().skip()
        finally:
            if self.loop == self.LOOP_NONE:  # unless somebody chose another mode meanwhile
                self.loop = self.LOOP_SINGLE


class LavalinkVoiceClient(discord.VoiceProtocol):
    """Voice protocol bridging discord.py voice state with Lavalink."""

    def __init__(self, client: discord.Client, channel: discord.abc.Connectable) -> None:
        self.client = client
        self.channel = channel
        self.guild_id = getattr(channel, "guild").id
        self._destroyed = False
        self.logger = logging.getLogger("VectoBeat.LavalinkVoice")

        if not hasattr(self.client, "lavalink"):
            raise RuntimeError("Lavalink client has not been initialised.")

        self.lavalink: lavalink.Client[VectoPlayer] = getattr(self.client, "lavalink")

    async def connect(
        self,
        *,
        timeout: float,
        reconnect: bool,
        self_deaf: bool = False,
        self_mute: bool = False,
    ) -> None:
        """Create or reuse a player and join the voice channel."""
        self.lavalink.player_manager.create(self.guild_id)
        await getattr(self.channel, "guild").change_voice_state(
            channel=self.channel, self_deaf=self_deaf, self_mute=self_mute
        )

    async def on_voice_server_update(self, data: Any) -> None:
        payload = {
            "t": "VOICE_SERVER_UPDATE",
            "d": data,
        }
        await self.lavalink.voice_update_handler(payload)

    async def on_voice_state_update(self, data: Any) -> None:
        channel_id = data.get("channel_id") if isinstance(data, dict) else None

        if not channel_id:
            await self._destroy()
            return

        self.channel = self.client.get_channel(int(channel_id))  # type: ignore[assignment]

        payload = {
            "t": "VOICE_STATE_UPDATE",
            "d": data,
        }
        await self.lavalink.voice_update_handler(payload)

    async def disconnect(self, *, force: bool = False) -> None:
        player = self.lavalink.player_manager.get(self.guild_id)

        if not player:
            return

        if not force and not player.is_connected:
            return

        await getattr(self.channel, "guild").change_voice_state(channel=None)
        player.channel_id = None
        await self._destroy()

    async def _destroy(self) -> None:
        self.cleanup()

        if self._destroyed:
            return

        self._destroyed = True
        try:
            await self.lavalink.player_manager.destroy(self.guild_id)
        except lavalink.ClientError:
            pass
        except ContentTypeError as exc:
            self.logger.warning(
                "Ignoring Lavalink response while destroying player %s: %s",
                self.guild_id,
                exc,
            )


class LavalinkManager:
    """Initialises and tears down Lavalink resources for the bot."""

    def __init__(self, bot: discord.Client, nodes: Sequence[LavalinkConfig]) -> None:
        self.bot = bot
        self.nodes: list[LavalinkConfig] = list(nodes)
        if not self.nodes:
            raise RuntimeError("At least one Lavalink node must be configured.")
        self.logger = logging.getLogger("VectoBeat.Lavalink")
        self._node_handles: dict[str, lavalink.Node] = {}
        self._nodes_by_region: dict[str, list[str]] = defaultdict(list)
        self._node_priority = {cfg.name: idx for idx, cfg in enumerate(self.nodes)}

    async def connect(self) -> None:
        if getattr(self.bot, "lavalink", None) is None:
            setattr(self.bot, "lavalink", MusicClient(self.bot.user.id))  # type: ignore[union-attr]

        client: lavalink.Client[VectoPlayer] = getattr(self.bot, "lavalink")
        tasks = [self._register_node(client, config) for config in self.nodes]
        await asyncio.gather(*tasks)

    async def _register_node(self, client: lavalink.Client[VectoPlayer], config: LavalinkConfig) -> lavalink.Node:
        existing = next((node for node in client.node_manager.nodes if node.name == config.name), None)
        if existing:
            self.logger.info("Lavalink node '%s' already registered.", existing.name)
            self._index_node(config, existing)
            return existing

        node = client.add_node(
            host=config.host,
            port=config.port,
            password=config.password,
            region=config.region,
            name=config.name,
            ssl=config.https,
            connect=False,
        )

        try:
            await node.connect(force=True)
            await asyncio.wait_for(node.get_version(), timeout=5)
        except AuthenticationError:
            self.logger.error(
                "Lavalink authentication failed for node '%s'. "
                "Verify the password in config.yml/.env matches the server configuration.",
                config.name,
            )
        except ClientConnectorError as exc:
            self.logger.error(
                "Could not reach Lavalink node '%s' at %s:%s (%s). Please ensure the server is running "
                "and accessible from this host.",
                config.name,
                config.host,
                config.port,
                exc.strerror or exc,
            )
        except asyncio.TimeoutError:
            self.logger.warning(
                "Timed out while verifying Lavalink node '%s'. Continuing but playback may fail.",
                config.name,
            )
        else:
            self.logger.info(
                "Authenticated Lavalink node %s (%s:%s, ssl=%s)",
                config.name,
                config.host,
                config.port,
                config.https,
            )
        self._index_node(config, node)
        return node

    def _index_node(self, config: LavalinkConfig, node: lavalink.Node) -> None:
        name = node.name
        self._node_handles[name] = node
        region = (config.region or "auto").lower()
        bucket = self._nodes_by_region.setdefault(region, [])
        if name not in bucket:
            bucket.append(name)
        auto_bucket = self._nodes_by_region.setdefault("auto", [])
        if name not in auto_bucket:
            auto_bucket.append(name)

    async def ensure_ready(self) -> None:
        """Ensure all configured nodes are connected and available."""
        client: lavalink.Client | None = getattr(self.bot, "lavalink", None)
        if not client:
            return

        reconnect_tasks = []
        for node in client.node_manager.nodes:
            if not node.available:
                reconnect_tasks.append(node.connect(force=True))

        if reconnect_tasks:
            await asyncio.gather(*reconnect_tasks, return_exceptions=True)

    async def close(self) -> None:
        if getattr(self.bot, "lavalink", None) is not None:
            try:
                await getattr(self.bot, "lavalink").close()
            except Exception as exc:  # pragma: no cover - defensive
                self.logger.error("Error closing Lavalink: %s", exc)

    async def route_player(self, player: VectoPlayer, region: str) -> None:
        cooldown_until = player.fetch("migration_cooldown_until")
        now = asyncio.get_running_loop().time()
        if isinstance(cooldown_until, (int, float)) and cooldown_until > now:
            remaining = cooldown_until - now
            self.logger.debug(
                "Skipping routing for guild %s; migration cooldown active for %.1fs.",
                player.guild_id,
                remaining,
            )
            return
        target = self._pick_node(region)
        if not target:
            return
        current = getattr(player.node, "name", None)
        if current == target.name:
            return
        try:
            await player.change_node(target)
            self.logger.debug(
                "Moved guild %s to Lavalink node %s (requested region=%s).",
                player.guild_id,
                target.name,
                region,
            )
            player.store("migration_cooldown_until", None)
        except (ClientResponseError, ContentTypeError) as exc:
            status = getattr(exc, "status", None)
            if status == 429 or isinstance(exc, ContentTypeError):
                retry_in = 30.0
                player.store("migration_cooldown_until", now + retry_in)
                self.logger.warning(
                    "Rate limited moving guild %s to node %s (status=%s); backing off for %.0fs.",
                    player.guild_id,
                    target.name,
                    status or "n/a",
                    retry_in,
                )
                return
            self.logger.warning(
                "Failed to move guild %s to node %s: %s", player.guild_id, target.name, exc
            )
        except Exception as exc:
            self.logger.warning(
                "Failed to move guild %s to node %s: %s", player.guild_id, target.name, exc
            )

    def _pick_node(self, region: str) -> lavalink.Node | None:
        region_key = (region or "auto").lower()
        order: list[str] = []
        if region_key != "auto":
            order.extend(self._nodes_by_region.get(region_key, []))
        order.extend(self._nodes_by_region.get("auto", []))
        for name in order:
            handle = self._node_handles.get(name)
            if handle and handle.available:
                return handle
        return None

    def priority(self, node_name: str) -> int:
        """Return the configured priority (lower is preferred)."""
        return self._node_priority.get(node_name, len(self._node_priority))
