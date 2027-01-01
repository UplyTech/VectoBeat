"""A song breaks off: the same song from another source, after three attempts the next one."""

import asyncio
from types import SimpleNamespace

import pytest
from lavalink.events import TrackEndEvent
from lavalink.server import EndReason

from tests.trouble_kit import Server, track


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
