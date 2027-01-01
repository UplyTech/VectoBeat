"""Music control for the website: player, queue, playlists, history, schedule and DJ roles.

The website checks who may do what before it calls the bot, and the status API
key protects the route. This service only does what a slash command could do.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Awaitable, Callable, Deque, Dict, Optional

import discord

from src.services.listening_stats_service import ListeningStats
from src.services.panel.dispatching import Dispatching
from src.services.panel.history import PanelHistory
from src.services.panel.messages import PanelMessages
from src.services.panel.people import People
from src.services.panel.playing import PanelPlayer
from src.services.panel.queueing import PanelQueue
from src.services.panel.rights import PanelRights
from src.services.panel.searching import PanelSearch
from src.services.panel.starter import StarterPlaylist
from src.services.panel.state import State
from src.services.panel.undo import Undo
from src.services.panel_errors import PanelError as PanelError
from src.services.playlist_library_service import PlaylistLibrary
from src.services.recap_service import RecapService
from src.services.rules_service import Rules
from src.services.schedule_service import ScheduleService
from src.utils.tracks import visible_song


class PanelService(
    Dispatching, People, Undo, State, PanelSearch, PanelPlayer, PanelQueue, PanelHistory, PanelRights,
    StarterPlaylist, PanelMessages,
):
    """Carries out requests from the Control Panel."""

    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self.logger = logging.getLogger("VectoBeat.Panel")
        self._task: Optional[asyncio.Task[None]] = None
        self._people: Dict[int, Dict[int, Dict[str, Any]]] = {}
        self._searches: Dict[str, Deque[float]] = {}
        self._undo: Dict[Any, Dict[str, Any]] = {}
        self._tidied: Any = None
        self._actions: Dict[str, Callable[[discord.Guild, Dict[str, Any]], Awaitable[Any]]] = {
            "state": self._state,
            "play": self._play,
            "pause": self._pause,
            "resume": self._resume,
            "skip": self._skip,
            "stop": self._stop,
            "volume": self._volume,
            "seek": self._seek,
            "loop": self._loop,
            "shuffle": self._shuffle,
            "remove": self._remove,
            "move": self._move,
            "clear": self._clear,
            "restore": self._restore,
            "search": self._search,
            "mood": self._mood,
            "lyrics": self._lyrics,
            "sound": self._sound,
            "channel": self._channel,
            "label": self._label,
            "playlist-load": self._playlist_load,
            "history": self._history,
            "dj": self._dj,
            "dj-set": self._dj_set,
            "setup": self._setup,
            "setup-save": self._setup_save,
        }
        # Larger parts of the panel have a service of their own.
        self.library = PlaylistLibrary(self)
        self.schedule = ScheduleService(self)
        self.stats = ListeningStats(self)
        self.recap = RecapService(self, self.stats)
        self.rules = Rules(self)
        for part in (self.library, self.schedule, self.stats, self.recap, self.rules):
            self._actions.update(part.actions)
        self.stats.personal.update(self.rules.personal)

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        client = getattr(self.bot, "lavalink", None)
        if client:
            client.add_event_hooks(self)
        if self._task is None:
            self._task = asyncio.create_task(self._schedule_loop())

    async def close(self) -> None:
        if self._task is None:
            return
        self._task.cancel()
        try:
            await self._task
        except asyncio.CancelledError:
            pass
        self._task = None

    # ------------------------------------------------------------------ helpers
    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    def _find(self, guild: discord.Guild) -> Any:
        client = getattr(self.bot, "lavalink", None)
        return client.player_manager.get(guild.id) if client else None

    def _player(self, guild: discord.Guild, *, playing: bool = False) -> Any:
        player = self._find(guild)
        if player is None or not getattr(player, "is_connected", False):
            raise PanelError("not_connected")
        if playing and not visible_song(player):
            raise PanelError("nothing_playing")
        return player
