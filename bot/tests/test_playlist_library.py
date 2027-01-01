"""Playlists in the panel: edited by several people, taken over from links and shared between servers."""

import asyncio

import pytest
from lavalink import LoadResult
from tests.panel_world import KAYA, MILA, song, world

from src.services.panel_errors import PanelError
from tests.playlist_library_kit import titles, with_list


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
