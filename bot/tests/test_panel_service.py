"""Music control from the Control Panel."""

import json
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from src.services.panel_service import PanelError, PanelService


class FakeRedis:
    """Just the few commands the service uses."""

    def __init__(self):
        self.lists, self.hashes, self.keys = {}, {}, {}

    async def lpush(self, key, value):
        self.lists.setdefault(key, []).insert(0, value)

    async def ltrim(self, key, start, end):
        self.lists[key] = self.lists[key][start : end + 1]

    async def lrange(self, key, start, end):
        return self.lists.get(key, [])[start : end + 1]

    async def hvals(self, key):
        return list(self.hashes.get(key, {}).values())

    async def hget(self, key, field):
        return self.hashes.get(key, {}).get(field)

    async def hexists(self, key, field):
        return field in self.hashes.get(key, {})

    async def hlen(self, key):
        return len(self.hashes.get(key, {}))

    async def hset(self, key, field, value):
        self.hashes.setdefault(key, {})[field] = value

    async def hdel(self, key, field):
        self.hashes.get(key, {}).pop(field, None)

    async def set(self, key, value, nx=False, ex=None):
        if nx and key in self.keys:
            return None
        self.keys[key] = value
        return True


def track(title, duration=1000):
    return SimpleNamespace(title=title, author="A", duration=duration, uri=None, artwork_url=None, source_name="youtube", requester=7)


def make(queue=(), current=None, connected=True, allowed=True, remaining=0):
    player = MagicMock()
    player.is_connected, player.queue, player.current, player.paused = connected, list(queue), current, False
    player.volume, player.loop, player.position, player.channel_id, player.guild_id = 80, 0, 500, 11, 1
    player.add.side_effect = lambda item: player.queue.append(item)
    for name in ("set_pause", "skip", "stop", "set_volume", "seek", "play"):
        setattr(player, name, AsyncMock())
    channel = SimpleNamespace(id=11, name="Living room", members=[SimpleNamespace(bot=False)])
    guild = MagicMock(id=1, voice_channels=[channel], roles=[SimpleNamespace(id=5), SimpleNamespace(id=6)])
    bot = MagicMock(guilds=[guild])
    bot.get_guild.side_effect = lambda guild_id: guild if guild_id == 1 else None
    bot.lavalink.player_manager.get.return_value = player
    bot.lavalink.get_tracks = AsyncMock()
    bot.queue_sync.publish_state = AsyncMock()
    bot.server_settings.check_queue_capacity = AsyncMock(return_value=SimpleNamespace(allowed=allowed, remaining=remaining))
    bot.server_settings.filter_tracks_for_guild = AsyncMock(side_effect=lambda _guild_id, tracks: (tracks, None, "core"))
    bot.dj_permissions.record_action = AsyncMock()
    bot.playlist_service = MagicMock(_redis=FakeRedis())
    bot.playlist_service.load_playlist = AsyncMock(return_value=([track("Saved")], None))
    return PanelService(bot), bot, player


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


@pytest.mark.asyncio
async def test_schedule_runs_once_in_its_minute_and_own_time_zone():
    service, bot, player = make()
    saved = await service.handle(
        1, "schedule-save", {"playlist": "friday", "days": [4], "time": "20:00", "timezone": "Europe/Berlin", "channelId": "11"}
    )
    friday_evening = datetime(2026, 7, 3, 18, 0, 30, tzinfo=timezone.utc)  # 20:00 in Berlin
    assert await service.run_due(friday_evening) == 1
    assert await service.run_due(friday_evening.replace(second=50)) == 0
    assert await service.run_due(friday_evening.replace(hour=20)) == 0
    assert [entry.title for entry in player.queue] == ["Saved"]
    await service.handle(1, "schedule-delete", {"id": saved["id"]})
    assert await service.handle(1, "schedule", {}) == []


@pytest.mark.asyncio
@pytest.mark.parametrize("change", [{"time": "25:00"}, {"days": []}, {"channelId": "99"}, {"timezone": "Mars/Base"}])
async def test_incomplete_schedule_is_refused(change):
    service, _bot, _player = make()
    data = {"playlist": "friday", "days": [4], "time": "20:00", "timezone": "Europe/Berlin", "channelId": "11", **change}
    with pytest.raises(PanelError):
        await service.handle(1, "schedule-save", data)


@pytest.mark.asyncio
async def test_history_keeps_the_latest_songs():
    service, bot, _player = make()
    for title in ("First", "Second"):
        await service.on_track_start(SimpleNamespace(track=track(title), player=SimpleNamespace(guild_id=1)))
    history = await service.handle(1, "history", {})
    assert [entry["title"] for entry in history] == ["Second", "First"]
    assert json.loads(bot.playlist_service._redis.lists["panel:history:1"][0])["playedAt"]
