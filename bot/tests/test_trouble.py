"""A song breaks off: the same song from another source, after three attempts the next one."""

import asyncio
import time
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import lavalink
import pytest
from lavalink.events import TrackEndEvent, TrackExceptionEvent, TrackStuckEvent
from lavalink.server import EndReason, Severity

from src.services.lavalink_service import MusicClient, VectoPlayer
from src.services.trouble_service import Troubles, same_song
from tests.session_world import World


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


@pytest.mark.asyncio
@pytest.mark.parametrize("stuck", [False, True])
async def test_the_same_song_goes_on_from_another_source_at_the_same_place(tmp_path, stuck):
    server = Server(tmp_path, [track("Another one", source="soundcloud"), track(source="soundcloud")])
    server.player._last_position, server.player.paused = 60_000, True  # paused, so the clock stands still
    now = await server.fail(stuck)
    assert (now.source_name, now.title, now.requester) == ("soundcloud", "Rooftop Static", 7)
    assert server.player.node.update_player.await_args.kwargs["position"] == 60_000
    assert [entry.title for entry in server.player.queue] == ["Next"]
    assert "Rooftop Static" in server.text.text()


@pytest.mark.asyncio
async def test_a_song_that_never_began_starts_from_the_beginning(tmp_path):
    server = Server(tmp_path, [track(source="soundcloud")])
    await server.fail()
    assert not server.player.node.update_player.await_args.kwargs.get("position")


@pytest.mark.asyncio
async def test_after_three_attempts_the_next_song_plays(tmp_path):
    server = Server(tmp_path, [track(source="soundcloud", number=number) for number in range(5)])
    played = [(await server.fail()).uri for _ in range(4)]
    assert len(set(played[:3])) == 3 and all("soundcloud" in uri for uri in played[:3])
    assert played[3].endswith("Next")
    assert len(server.text.messages) == 1  # one message that changes, not four


@pytest.mark.asyncio
async def test_nothing_fitting_means_the_next_song_at_once(tmp_path):
    server = Server(tmp_path, [track("Rooftop Static (Karaoke)", source="soundcloud"), track(ms=500_000, source="soundcloud")])
    assert (await server.fail()).title == "Next"


@pytest.mark.asyncio
@pytest.mark.parametrize("loop", [1, 2])
async def test_a_broken_song_does_not_come_back_on_repeat(tmp_path, loop):
    server = Server(tmp_path)
    server.player.loop = loop
    assert (await server.fail()).title == "Next"
    assert server.player.queue == [] and server.player.loop == loop


@pytest.mark.asyncio
async def test_whoever_skips_meanwhile_is_right(tmp_path):
    server = Server(tmp_path, [track(source="soundcloud")])
    song, gate = server.player.current, asyncio.Event()

    async def slow(_query):
        await gate.wait()
        return SimpleNamespace(tracks=[track(source="soundcloud")])
    server.bot.lavalink.get_tracks = slow
    await server.player.handle_event(TrackEndEvent(server.player, song, EndReason.LOAD_FAILED))
    await asyncio.sleep(0)
    await server.player.skip()
    server.confirm()
    gate.set()
    await server.bot.troubles.settled(1)
    assert server.confirm().title == "Next"


@pytest.mark.asyncio
async def test_when_nothing_plays_at_all_the_queue_stays(tmp_path):
    server = Server(tmp_path)
    server.player.queue = [track(f"Song {number}") for number in range(20)]
    for _ in range(5):
        now = await server.fail()
    assert now is None and len(server.player.queue) == 16
    assert "/resume" in server.text.text()


@pytest.mark.asyncio
async def test_a_server_can_switch_the_message_off(tmp_path):
    server = Server(tmp_path, [track(source="soundcloud")], chatNotes="none")
    await server.fail()
    assert not server.text.messages


@pytest.mark.asyncio
async def test_the_rules_of_the_server_hold_for_the_other_source(tmp_path):
    server = Server(tmp_path, [track(author="Blocked Band", title="Rooftop Static", source="soundcloud")], blockedSongs="Blocked Band")
    assert (await server.fail()).title == "Next"


@pytest.mark.parametrize("other, fits", [
    (track(source="soundcloud"), True),
    (track("The Cats - Rooftop Static (Official Video)", source="soundcloud", ms=204_000), True),
    (track("Rooftop Static (Nightcore)", source="soundcloud"), False),
    (track("Rooftop Static (Live)", source="soundcloud"), False),
    (track("Rooftop", source="soundcloud"), False),
    (track("Rooftop Static", author="Somebody", ms=200_500, source="soundcloud"), True),
    (track(ms=260_000, source="soundcloud"), False),
])
def test_what_counts_as_the_same_song(other, fits):
    assert same_song(track(), other) is fits
