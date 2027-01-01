"""Values that several files of this folder share."""

import time
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import lavalink
from lavalink.events import TrackEndEvent, TrackExceptionEvent, TrackStuckEvent
from lavalink.server import EndReason, Severity
from tests.session_world import World

from src.services.lavalink.client import MusicClient
from src.services.lavalink.player import VectoPlayer
from src.services.trouble_service import Troubles


def track(title="Rooftop Static", author="The Cats", source="youtube", ms=200_000, number=""):
    info = {"identifier": f"{source}{title}{number}", "isSeekable": True, "author": author, "length": ms, "isStream": False,
            "title": title, "uri": f"https://{source}.test/{title}{number}", "sourceName": source, "position": 0}
    return lavalink.AudioTrack({"encoded": f"{source}:{title}{number}", "info": info}, 7)


class Server(World):
    """The world of the session tests with a real player."""

    def __init__(self, tmp_path, found=(), **stored):
        super().__init__(tmp_path, **stored)
        client = MusicClient(99)
        client._dispatch_event = MagicMock()
        node = MagicMock(client=client)
        node.update_player = AsyncMock(return_value={"paused": False, "volume": 100})
        node.manager.client = client
        self.player = VectoPlayer(1, node)
        self.player.client = client
        self.player.channel_id, self.player.text_channel_id = 10, 20
        self.player.current, self.player.queue = track(), [track("Next")]
        self.player._last_update = int(time.monotonic() * 1000)
        self.found = {"scsearch": list(found)}
        self.searches = []
        self.bot.lavalink.get_tracks = self.search
        self.bot.troubles = Troubles(self.bot)
        client.rescue = self.bot.troubles.rescue

    async def search(self, query):
        self.searches.append(query)
        return SimpleNamespace(tracks=list(self.found.get(query.split(":")[0], [])), load_type="search")

    def confirm(self):
        if self.player._next:
            self.player.current, self.player._next = self.player._next, None
            self.player._last_update = int(time.monotonic() * 1000)
        return self.player.current

    async def fail(self, stuck=False):
        """What Lavalink reports: an exception first, then the end of the song."""
        song = self.confirm()
        if stuck:
            await self.player.handle_event(TrackStuckEvent(self.player, song, 10_000))
        else:
            await self.player.handle_event(TrackExceptionEvent(self.player, song, "403", Severity.COMMON, "", ""))
            await self.player.handle_event(TrackEndEvent(self.player, song, EndReason.LOAD_FAILED))
        await self.bot.troubles.settled(1)
        return self.confirm()
