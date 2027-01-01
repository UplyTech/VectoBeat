"""Music control from the Control Panel."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services.panel_service import PanelError
from tests.panel_service_kit import make, track


@pytest.mark.asyncio
async def test_state_describes_player_queue_and_channels():
    service, _bot, _player = make(queue=[track("B")], current=track("A"))
    state = await service.handle(1, "state", {})
    assert state["nowPlaying"]["title"] == "A"
    assert [entry["title"] for entry in state["queue"]] == ["B"]
    assert state["channels"] == [{"id": "11", "name": "Living room", "listeners": 1}]


@pytest.mark.asyncio
@pytest.mark.parametrize("guild_id, action, code", [(2, "state", "bot_not_on_server"), (1, "format-disk", "unknown_action")])
async def test_unknown_server_or_action_is_refused(guild_id, action, code):
    service, _bot, _player = make()
    with pytest.raises(PanelError, match=code):
        await service.handle(guild_id, action, {})


@pytest.mark.asyncio
async def test_controls_need_a_connected_player():
    service, _bot, _player = make(connected=False)
    with pytest.raises(PanelError, match="not_connected"):
        await service.handle(1, "pause", {})


@pytest.mark.asyncio
async def test_play_takes_one_search_result_and_starts():
    service, bot, player = make()
    bot.lavalink.get_tracks.return_value = SimpleNamespace(load_type="search", tracks=[track("Hit"), track("Other")])
    result = await service.handle(1, "play", {"query": "hit", "actorId": "42"})
    assert result == {"added": 1, "title": "Hit"}
    assert [entry.title for entry in player.queue] == ["Hit"]
    assert player.queue[0].requester == 42
    player.play.assert_awaited_once()


@pytest.mark.asyncio
async def test_queue_limit_of_the_plan_applies():
    service, _bot, player = make(allowed=False, remaining=0)
    with pytest.raises(PanelError, match="queue_full"):
        await service.handle(1, "playlist-load", {"name": "friday"})
    assert player.queue == []


@pytest.mark.asyncio
async def test_remove_refuses_when_the_queue_has_moved_on():
    service, _bot, player = make(queue=[track("A"), track("B")])
    with pytest.raises(PanelError, match="queue_changed"):
        await service.handle(1, "remove", {"index": 0, "title": "B"})
    await service.handle(1, "remove", {"index": 1, "title": "B"})
    assert [entry.title for entry in player.queue] == ["A"]


@pytest.mark.asyncio
async def test_move_reorders():
    service, _bot, player = make(queue=[track("A"), track("B"), track("C")])
    await service.handle(1, "move", {"from": 2, "to": 0})
    assert [entry.title for entry in player.queue] == ["C", "A", "B"]


@pytest.mark.asyncio
async def test_actions_from_the_panel_appear_in_the_dj_log():
    service, bot, _player = make(current=track("A"))
    await service.handle(1, "skip", {"actorId": "42"})
    call = bot.dj_permissions.record_action.await_args
    assert call.args[1].id == 42 and call.args[2] == "skip"


@pytest.mark.asyncio
async def test_volume_stays_between_0_and_200():
    service, _bot, player = make()
    await service.handle(1, "volume", {"value": 900})
    player.set_volume.assert_awaited_once_with(200)


@pytest.mark.asyncio
async def test_dj_roles_of_other_servers_are_ignored():
    service, bot, _player = make()
    bot.dj_permissions.set_roles = AsyncMock()
    bot.dj_permissions.config.return_value = SimpleNamespace(roles=[5], audit=[])
    service._dj = AsyncMock(return_value={})
    await service.handle(1, "dj-set", {"roles": ["5", "999", "x"]})
    bot.dj_permissions.set_roles.assert_awaited_once_with(1, [5])
