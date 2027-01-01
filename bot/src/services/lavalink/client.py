"""Connection to the music servers."""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from typing import Any

import discord
import lavalink
from aiohttp import ContentTypeError
from lavalink.events import TrackEndEvent, TrackExceptionEvent, TrackStartEvent, TrackStuckEvent
from lavalink.server import LoadResult, LoadType

from src.services import seats
from src.services.lavalink.player import VectoPlayer, is_greeting
from src.utils import addresses, youtube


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
