"""Taking changes of the queue back on the website."""

import time

import pytest
from tests.panel_service_kit import make, track

from src.services.panel import common as panel_common
from src.services.panel_service import PanelError
from tests.panel_player_kit import found


# ---------------------------------------------------------------- undo
@pytest.mark.asyncio
async def test_emptying_can_be_undone_and_keeps_songs_added_since():
    service, _bot, player = make(queue=[track("A"), track("B")], current=track("Now"))
    token = (await service.handle(1, "clear", {}))["undo"]
    assert player.queue == []
    player.queue.append(track("New"))
    await service.handle(1, "restore", {"undo": token})
    assert [entry.title for entry in player.queue] == ["A", "B", "New"]
    with pytest.raises(PanelError, match="undo_gone"):
        await service.handle(1, "restore", {"undo": token})


@pytest.mark.asyncio
async def test_undo_of_stop_plays_the_song_from_where_it_was():
    now = track("Now")
    service, _bot, player = make(queue=[track("A")], current=now)
    player.position = 61_000
    token = (await service.handle(1, "stop", {}))["undo"]
    player.current = None
    await service.handle(1, "restore", {"undo": token})
    player.play.assert_awaited_once_with(now, start_time=61_000)
    assert [entry.title for entry in player.queue] == ["A"]


@pytest.mark.asyncio
async def test_undo_does_not_bring_back_songs_that_have_played_since():
    service, _bot, player = make(queue=[track("A"), track("B"), track("C")], current=track("Now"))
    token = (await service.handle(1, "remove", {"index": 2, "title": "C"}))["undo"]
    player.queue.pop(0)
    await service.handle(1, "restore", {"undo": token})
    assert [entry.title for entry in player.queue] == ["B", "C"]


@pytest.mark.asyncio
async def test_undo_of_adding_takes_the_songs_out_again():
    service, bot, player = make(queue=[track("A")], current=track("Now"))
    bot.lavalink.get_tracks.return_value = found(track("Hit"))
    token = (await service.handle(1, "play", {"query": "hit"}))["undo"]
    await service.handle(1, "restore", {"undo": token})
    assert [entry.title for entry in player.queue] == ["A"]


@pytest.mark.asyncio
async def test_undo_runs_out(monkeypatch):
    service, _bot, _player = make(queue=[track("A")], current=track("Now"))
    token = (await service.handle(1, "clear", {}))["undo"]
    later = time.monotonic() + panel_common.UNDO_SECONDS + 1
    monkeypatch.setattr("time.monotonic", lambda: later)
    with pytest.raises(PanelError, match="undo_gone"):
        await service.handle(1, "restore", {"undo": token})


@pytest.mark.asyncio
async def test_sorting_refuses_when_the_queue_has_moved_on():
    service, _bot, player = make(queue=[track("A"), track("B")], current=track("Now"))
    with pytest.raises(PanelError, match="queue_changed"):
        await service.handle(1, "move", {"from": 0, "to": 1, "title": "B"})
    assert [entry.title for entry in player.queue] == ["A", "B"]
