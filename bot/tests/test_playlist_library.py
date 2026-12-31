"""Playlists in the panel: edited by several people, taken over from links and shared between servers."""

import asyncio
import json
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from lavalink import LoadResult
from lavalink.server import LoadResultError, PlaylistInfo

from src.services.panel_errors import PanelError
from src.services.playlist_library_service import PlaylistLibrary, service_of
from tests.panel_world import KAYA, MILA, song, utc, world


def titles(playlist):
    return [entry["title"] for entry in playlist["tracks"]]


async def with_list(*names, **options):
    service, bot, player = world(**options)
    await bot.playlist_service.save_playlist(1, "friday", [song(name) for name in names])
    return service, bot, player, await service.handle(1, "playlist", {"name": "friday"})


# ------------------------------------------------------------------ edit together
@pytest.mark.asyncio
async def test_two_people_editing_at_once_lose_nothing():
    service, bot, _player, playlist = await with_list("A", "B", "C", "D")
    ids = [entry["id"] for entry in playlist["tracks"]]
    bot.lavalink.get_tracks.side_effect = lambda _query: LoadResult.from_search([song("New")])
    # Somebody else saves between the read and the write of the first change.
    redis = service._redis
    original, raced = redis.get, []

    async def slow_get(key):
        value = await original(key)
        if key == "playlist:1:friday" and not raced:
            raced.append(True)
            await service.handle(1, "playlist-edit", {"name": "friday", "op": "remove", "ids": [ids[1]], "actorId": MILA})
        return value

    redis.get = slow_get
    await asyncio.gather(
        service.handle(1, "playlist-edit", {"name": "friday", "op": "move", "id": ids[3], "before": ids[0], "actorId": KAYA}),
        service.handle(1, "playlist-edit", {"name": "friday", "op": "add", "query": "new", "actorId": KAYA}),
    )
    assert titles(await service.handle(1, "playlist", {"name": "friday"})) == ["D", "A", "C", "New"]


@pytest.mark.asyncio
async def test_a_change_to_a_song_that_has_gone_is_refused():
    service, _bot, _player, playlist = await with_list("A", "B")
    first = playlist["tracks"][0]["id"]
    await service.handle(1, "playlist-edit", {"name": "friday", "op": "remove", "ids": [first]})
    for change in ({"op": "remove", "ids": [first]}, {"op": "move", "id": first}):
        with pytest.raises(PanelError, match="playlist_changed"):
            await service.handle(1, "playlist-edit", {"name": "friday", **change})


@pytest.mark.asyncio
async def test_the_last_change_names_who_and_what():
    service, _bot, _player, playlist = await with_list("A", "B")
    await service.handle(1, "playlist-edit", {"name": "friday", "op": "remove", "ids": [playlist["tracks"][1]["id"]], "actorId": MILA})
    change = (await service.handle(1, "playlists", {}))[0]["change"]
    assert (change["name"], change["what"], change["title"], change["count"]) == ("Mila", "removed", "B", 1)
    assert change["at"] and "by" not in change


@pytest.mark.asyncio
@pytest.mark.parametrize("change", [
    lambda ids: {"op": "remove", "ids": [ids[0], ids[1], ids[3]]},
    lambda ids: {"op": "move", "id": ids[0]},
    lambda ids: {"op": "move", "id": ids[3], "before": ids[1]},
    lambda ids: {"op": "rename", "title": "Party"},
])
async def test_every_change_can_be_taken_back(change):
    service, _bot, _player, playlist = await with_list("A", "B", "C", "D")
    ids = [entry["id"] for entry in playlist["tracks"]]
    answer = await service.handle(1, "playlist-edit", {"name": "friday", **change(ids)})
    assert await service.handle(1, "playlist-undo", {"undo": answer["undo"]}) == {"name": "friday"}
    assert titles(await service.handle(1, "playlist", {"name": "friday"})) == ["A", "B", "C", "D"]
    with pytest.raises(PanelError, match="undo_gone"):
        await service.handle(1, "playlist-undo", {"undo": answer["undo"]})


@pytest.mark.asyncio
async def test_a_deleted_playlist_comes_back():
    service, _bot, _player, _playlist = await with_list("A")
    undo = (await service.handle(1, "playlist-delete", {"name": "friday"}))["undo"]
    assert await service.handle(1, "playlists", {}) == []
    await service.handle(1, "playlist-undo", {"undo": undo})
    assert titles((await service.handle(1, "playlists", {}))[0]) == ["A"]


@pytest.mark.asyncio
async def test_renaming_does_not_replace_another_playlist():
    service, bot, _player, _playlist = await with_list("A")
    await bot.playlist_service.save_playlist(1, "focus", [song("B")])
    with pytest.raises(PanelError, match="playlist_exists"):
        await service.handle(1, "playlist-edit", {"name": "friday", "op": "rename", "title": "Focus"})
    answer = await service.handle(1, "playlist-edit", {"name": "friday", "op": "rename", "title": "Friday"})
    assert (answer["name"], (await service.handle(1, "playlist", {"name": "friday"}))["title"]) == ("friday", "Friday")


@pytest.mark.asyncio
async def test_an_edited_list_no_longer_follows_its_link():
    service, bot, _player, _playlist = await with_list()
    await bot.playlist_service.save_playlist(1, "linked", [song("A"), song("B")], metadata={"sync": {"source": "https://x"}})
    playlist = await service.handle(1, "playlist", {"name": "linked"})
    assert playlist["linked"] is True
    await service.handle(1, "playlist-edit", {"name": "linked", "op": "remove", "ids": [playlist["tracks"][0]["id"]]})
    assert (await service.handle(1, "playlist", {"name": "linked"}))["linked"] is False


@pytest.mark.asyncio
async def test_saving_the_queue_does_not_replace_a_playlist():
    service, _bot, _player = world(current=song("Now"), queue=[song("Next")])
    assert (await service.handle(1, "playlist-save", {"name": "Friday"}))["count"] == 2
    with pytest.raises(PanelError, match="playlist_exists"):
        await service.handle(1, "playlist-save", {"name": "friday"})


@pytest.mark.asyncio
async def test_the_limit_of_the_plan_applies():
    service, bot, _player = world(tier="starter")
    for number in range(50):
        await bot.playlist_service.save_playlist(1, f"list {number}", [])
    with pytest.raises(PanelError, match="playlist_limit"):
        await service.handle(1, "playlist-save", {"name": "one more", "empty": True})


# ------------------------------------------------------------------ take over from a link
@pytest.mark.parametrize("url, name", [
    ("https://open.spotify.com/playlist/37i9", "spotify"), ("https://open.spotify.com/intl-de/album/1", "spotify"),
    ("https://music.youtube.com/playlist?list=PL1", "youtube"), ("https://youtu.be/x?list=PL1", "youtube"),
    ("https://music.apple.com/de/playlist/x/pl.1", "applemusic"), ("https://www.deezer.com/playlist/1", "deezer"),
    ("https://soundcloud.com/a/sets/b", "soundcloud"), ("https://someone.bandcamp.com/album/x", "bandcamp"),
    ("https://spotify.com.evil.test/playlist/1", None), ("http://127.0.0.1/list", None), ("file:///etc/passwd", None),
])
def test_services_are_recognised_by_their_host(url, name):
    found = service_of(url)
    assert (found[0] if found else None) == name


@pytest.mark.asyncio
async def test_a_link_brings_the_whole_playlist():
    service, bot, _player = world()
    bot.lavalink.get_tracks.return_value = LoadResult.from_playlist([song(f"Song {i}") for i in range(230)], PlaylistInfo("Roadtrip: 2026"))
    link = {"source": "https://open.spotify.com/playlist/37i9", "actorId": KAYA}
    look = await service.handle(1, "playlist-import", {**link, "look": True})
    assert (look["title"], look["count"], len(look["songs"])) == ("Roadtrip 2026", 230, 5)
    assert await service.handle(1, "playlists", {}) == []
    answer = await service.handle(1, "playlist-import", link)
    assert (answer["name"], answer["count"]) == ("roadtrip 2026", 230)
    assert (await service.handle(1, "playlist-import", link))["name"] == "roadtrip 2026 2"
    assert len((await service.handle(1, "playlist", {"name": "roadtrip 2026"}))["tracks"]) == 230


@pytest.mark.asyncio
@pytest.mark.parametrize("source, result, code", [
    ("https://music.apple.com/de/playlist/x/pl.1", None, "source_missing"),
    ("https://example.org/list", None, "link_unknown"),
    ("friday", None, "link_unknown"),
    ("https://open.spotify.com/track/1", LoadResult.from_track(song("One")), "link_is_song"),
    ("https://open.spotify.com/playlist/1", LoadResult.empty(), "link_closed"),
    ("https://open.spotify.com/playlist/1", LoadResult.from_error(LoadResultError({"message": "x", "severity": "common", "cause": "x"})), "link_closed"),
])
async def test_a_link_that_does_not_work_says_why(source, result, code):
    service, bot, _player = world()
    bot.lavalink.get_tracks.return_value = result
    with pytest.raises(PanelError, match=code):
        await service.handle(1, "playlist-import", {"source": source})


@pytest.mark.asyncio
async def test_services_are_sorted_by_what_the_bot_and_the_plan_can_do():
    service, bot, _player = world()
    bot.server_settings.source_policy = AsyncMock(return_value=("core", {"youtube", "spotify"}))
    answer = await service.handle(1, "playlist-sources", {})
    assert (answer["works"], answer["plan"], "applemusic" in answer["missing"]) == (["spotify", "youtube"], ["soundcloud"], True)
    bot.lavalink.node_manager.available_nodes = []
    service.library._sources = (0.0, None)
    answer = await service.handle(1, "playlist-sources", {})
    assert (answer["sure"], answer["missing"]) == (False, [])


# ------------------------------------------------------------------ share
@pytest.mark.asyncio
async def test_a_shared_playlist_reaches_another_server_without_names():
    service, _bot, _player, _playlist = await with_list("A", "B")
    code = (await service.handle(1, "playlist-share", {"name": "friday"}))["code"]
    stored = service._redis.keys[f"playlist-share:{code.replace('-', '')}"]
    assert all("requester" not in entry for entry in json.loads(stored)["tracks"])
    for source in (code, code.lower().replace("-", ""), f"https://vectobeat.uplytech.de/playlist/{code}"):
        look = await service.handle(1, "playlist-import", {"source": source, "look": True})
        assert (look["title"], look["count"], look["server"]) == ("friday", 2, "Friday Lounge")
    assert (await service.handle(1, "playlist-import", {"source": code, "name": "From friends"}))["name"] == "from friends"
    with pytest.raises(PanelError, match="code_unknown"):
        await service.handle(1, "playlist-import", {"source": "ABCDE-FGHJK"})


def test_a_spotify_link_is_not_a_code():
    assert PlaylistLibrary._code("https://open.spotify.com/playlist/ABCDEFGHJK") is None


# ------------------------------------------------------------------ from an evening
@pytest.mark.asyncio
async def test_an_evening_becomes_a_playlist_in_its_order():
    service, bot, _player = world()
    start = utc(2026, 7, 3, 19)
    for minute, title in enumerate(["First", "Second", "First", "Third"]):
        entry = {"title": title, "author": "A", "duration": 1000, "uri": f"https://x/{title}", "playedAt": (start + timedelta(minutes=minute)).isoformat(), "requester": KAYA}
        if title != "Second":
            entry["encoded"] = f"enc-{title}"
        await service._redis.lpush("panel:history:1", json.dumps(entry))
    bot.lavalink.get_tracks.return_value = SimpleNamespace(load_type="track", tracks=[song("Second")])
    answer = await service.handle(1, "playlist-from-evening", {"name": "Friday", "from": "2026-07-03T18:00:00.000Z", "to": "2026-07-03T19:02:30Z"})
    assert (answer["count"], answer["missing"]) == (2, 0)
    assert titles(await service.handle(1, "playlist", {"name": "friday"})) == ["First", "Second"]
    bot.lavalink.get_tracks.assert_awaited_once_with("https://x/Second")
