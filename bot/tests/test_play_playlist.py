"""/play with the link of a playlist adds every song, not only the first one."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from lavalink import LoadResult
from lavalink.server import LoadType, PlaylistInfo

from src.services.server_settings_service import QueueCapacity
from src.utils.tracks import load_kind
from tests.test_who_may import Music, song


@pytest.mark.parametrize("value, kind", [
    (LoadType.PLAYLIST, "playlist"), ("PLAYLIST_LOADED", "playlist"), ("playlist", "playlist"),
    (LoadType.SEARCH, "search"), ("SEARCH_RESULT", "search"), (LoadType.TRACK, "track"),
    (LoadType.EMPTY, "empty"), ("NO_MATCHES", "empty"), (LoadType.ERROR, "error"), ("LOAD_FAILED", "error"),
])
def test_load_kind_knows_both_versions_of_lavalink(value, kind):
    assert load_kind(SimpleNamespace(load_type=value)) == kind


def playlist(count, selected=-1):
    return LoadResult.from_playlist([song(f"Song {i}") for i in range(count)], PlaylistInfo("Friday", selected))


async def play(tmp_path, result):
    server = Music(tmp_path)
    server.controls._resolve = AsyncMock(return_value=result)
    await server.play(1)
    return server


@pytest.mark.asyncio
async def test_a_playlist_link_adds_every_song(tmp_path):
    server = await play(tmp_path, playlist(40))
    assert [entry.title for entry in server.player.queue if entry.title.startswith("Song ")] == [f"Song {i}" for i in range(40)]


@pytest.mark.asyncio
async def test_a_playlist_starts_with_the_chosen_song(tmp_path):
    server = await play(tmp_path, playlist(4, selected=2))
    assert [entry.title for entry in server.player.queue if entry.title.startswith("Song ")] == ["Song 2", "Song 3", "Song 0", "Song 1"]


@pytest.mark.asyncio
async def test_a_playlist_that_is_too_long_is_added_as_far_as_it_fits(tmp_path):
    server = Music(tmp_path)
    server.controls._resolve = AsyncMock(return_value=playlist(40))
    server.controls._guard_queue_capacity = AsyncMock(return_value=(False, QueueCapacity(False, 100, 10, "free")))
    await server.play(1)
    assert len([entry for entry in server.player.queue if entry.title.startswith("Song ")]) == 10


@pytest.mark.asyncio
async def test_a_search_adds_one_song(tmp_path):
    server = await play(tmp_path, LoadResult.from_search([song("Song a"), song("Song b")]))
    assert [entry.title for entry in server.player.queue if entry.title.startswith("Song ")] == ["Song a"]
