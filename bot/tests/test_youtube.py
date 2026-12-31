"""The switch for YouTube: off, nothing is searched or played there, and nothing is lost."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import lavalink
import pytest
from lavalink.server import LoadResult, LoadType

from src.services.lavalink_service import MusicClient
from src.services.managed_settings_service import ManagedSettings
from src.services.panel_errors import PanelError
from src.services.panel_service import PanelService
from src.utils import youtube
from tests.test_trouble import Server, track


@pytest.fixture(autouse=True)
def switched_off(monkeypatch):
    monkeypatch.setenv("YOUTUBE_ENABLED", "false")


def server(tmp_path, *found, queue=()):
    world = Server(tmp_path, found)
    client = world.player.client
    client.elsewhere, client.left_out = world.bot.troubles.elsewhere, world.bot.troubles.left_out
    world.player.current, world.player.queue = None, list(queue)
    return world


def sent(world):
    """The encoded songs that Lavalink got."""
    return [call.kwargs.get("track", {}).get("encoded") if isinstance(call.kwargs.get("track"), dict) else call.kwargs.get("encoded_track")
            for call in world.player.node.update_player.await_args_list]


def test_off_unless_it_says_otherwise():
    assert not youtube.youtube_enabled({})
    assert not youtube.youtube_enabled({"YOUTUBE_ENABLED": "yes"})
    assert youtube.youtube_enabled({"YOUTUBE_ENABLED": " True "})


def test_links_and_searches_are_recognised():
    for link in ("https://www.youtube.com/watch?v=1", "https://youtu.be/1", "http://music.youtube.com/x", "https://m.youtube.com/x", "https://www.youtube-nocookie.com/embed/1"):
        assert youtube.refused(link), link
    for other in ("https://soundcloud.com/a/b", "https://notyoutube.com/x", "https://youtube.com.evil.test/x", "youtube hits", "https://["):
        assert not youtube.refused(other), other
    assert youtube.elsewhere("ytsearch:a: b") == "scsearch:a: b"
    assert youtube.elsewhere("ytmsearch:a") == youtube.elsewhere("ytsearch10:a") == "scsearch:a"
    assert youtube.elsewhere("scsearch:ytsearch:a") == "scsearch:ytsearch:a"


def test_the_client_asks_elsewhere_and_leaves_out_what_is_from_there():
    async def scenario():
        client = MusicClient(99)
        result = LoadResult(LoadType.SEARCH, [track(), track(source="soundcloud")])
        with patch.object(lavalink.Client, "get_tracks", AsyncMock(return_value=result)) as ask:
            found = await client.get_tracks("ytsearch:rooftop")
            assert ask.await_args.args[0] == "scsearch:rooftop"
            assert [song.source_name for song in found.tracks] == ["soundcloud"]
            ask.reset_mock()
            assert (await client.get_tracks("https://youtu.be/1")).load_type is LoadType.EMPTY
            ask.assert_not_awaited()
    asyncio.run(scenario())


def test_switched_on_everything_is_as_before(monkeypatch):
    monkeypatch.setenv("YOUTUBE_ENABLED", "true")

    async def scenario():
        with patch.object(lavalink.Client, "get_tracks", AsyncMock(return_value=LoadResult(LoadType.SEARCH, [track()]))) as ask:
            assert len((await MusicClient(99).get_tracks("ytsearch:a")).tracks) == 1
            assert ask.await_args.args[0] == "ytsearch:a"
    asyncio.run(scenario())


@pytest.mark.parametrize("source", ["youtube", "youtubemusic", "spotify", "applemusic"])
def test_a_song_in_the_queue_plays_from_another_service(tmp_path, source):
    async def scenario():
        world = server(tmp_path, track(source="soundcloud"), queue=[track(source=source)])
        await world.player.play()
        assert world.player._next.source_name == "soundcloud"
        assert world.player._next.requester == 7
        assert not any(search.startswith(("yt", "am")) for search in world.searches)
        assert all("youtube" not in str(entry) for entry in sent(world))
    asyncio.run(scenario())


def test_other_services_are_left_alone(tmp_path):
    async def scenario():
        world = server(tmp_path, queue=[track(source="deezer")])
        await world.player.play()
        assert world.player._next.source_name == "deezer"
        assert world.searches == []
    asyncio.run(scenario())


def test_without_a_replacement_the_next_song_plays_and_somebody_says_why(tmp_path):
    async def scenario():
        world = server(tmp_path, queue=[track("Only there"), track("Fine", source="soundcloud")])
        await world.player.play()
        assert world.player._next.title == "Fine"
        assert "YouTube" in world.text.text()
        assert "Only there" in world.text.text()
    asyncio.run(scenario())


def test_a_long_queue_from_youtube_is_not_used_up(tmp_path):
    async def scenario():
        world = server(tmp_path, queue=[track(f"Song number {index}") for index in range(20)])
        await world.player.play()
        assert world.player.current is None and world.player._next is None
        assert len(world.player.queue) >= 14
    asyncio.run(scenario())


def test_the_panel_says_that_youtube_is_off():
    async def scenario():
        service = SimpleNamespace(_check_pace=lambda _actor: None)
        for action in (PanelService._play, PanelService._search):
            with pytest.raises(PanelError) as error:
                await action(service, SimpleNamespace(id=1), {"query": "https://youtu.be/1"})
            assert error.value.code == "youtube_off"
    asyncio.run(scenario())


def test_switching_off_moves_what_is_playing(tmp_path):
    async def scenario():
        world = server(tmp_path, track(source="soundcloud"))
        world.player.current = track()
        world.bot.lavalink.player_manager = SimpleNamespace(players={1: world.player})
        world.bot.search_cache = SimpleNamespace(clear=lambda: world.searches.append("cleared"))
        await ManagedSettings(world.bot, SimpleNamespace(api_key="x", base_url="http://x"))._youtube_changed()
        assert world.searches[0] == "cleared"
        assert world.player._next.source_name == "soundcloud"
        assert world.player.queue == []
    asyncio.run(scenario())
