"""What the player page of the Control Panel can do beyond play and skip."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import lavalink
import pytest
from redis import RedisError

from src.services import panel_service
from src.services.panel_service import SEARCHES, PanelError
from tests.test_panel_service import make, track

LISTENER, OTHER_BOT, OWN_BOT = 7, 8, 99


def member(user_id, name, bot=False):
    return SimpleNamespace(id=user_id, display_name=name, bot=bot, display_avatar=SimpleNamespace(url=f"https://cdn/{user_id}.png"))


def with_people(bot, *people):
    """The bot keeps no members in memory: only voice states, and a question to Discord."""
    bot.user = SimpleNamespace(id=OWN_BOT)
    guild = bot.guilds[0]
    guild.voice_channels[0].members = []
    guild.voice_channels[0].voice_states = {OWN_BOT: None, **{person.id: None for person in people}}
    guild.query_members = AsyncMock(return_value=list(people))
    return guild


def found(*tracks, kind="SEARCH", name=None):
    return SimpleNamespace(load_type=kind, tracks=list(tracks), playlist_info=SimpleNamespace(name=name))


# ---------------------------------------------------------------- who listens
@pytest.mark.asyncio
async def test_state_names_listeners_and_requesters_without_member_cache():
    service, bot, _player = make(queue=[track("B")], current=track("A"))
    guild = with_people(bot, member(LISTENER, "Mila"), member(OTHER_BOT, "Other bot", bot=True))
    state = await service.handle(1, "state", {})
    assert state["listeners"] == [{"id": "7", "name": "Mila", "avatar": "https://cdn/7.png"}]
    assert state["channels"][0]["listeners"] == 1
    assert state["nowPlaying"]["requesterName"] == "Mila"
    assert state["queue"][0]["requesterName"] == "Mila"
    await service.handle(1, "state", {})
    guild.query_members.assert_awaited_once()


@pytest.mark.asyncio
async def test_state_works_when_discord_does_not_answer():
    service, bot, _player = make(current=track("A"))
    guild = with_people(bot, member(LISTENER, "Mila"))
    guild.query_members = AsyncMock(side_effect=TimeoutError)
    state = await service.handle(1, "state", {})
    assert state["listeners"] == [{"id": "7", "name": None, "avatar": None}]
    assert state["nowPlaying"]["requesterName"] is None


# ---------------------------------------------------------------- search
@pytest.mark.asyncio
async def test_search_returns_six_songs_and_plays_nothing():
    service, bot, player = make()
    bot.search_cache = None
    bot.lavalink.get_tracks.return_value = found(*(track(f"Song {i}") for i in range(20)))
    answer = await service.handle(1, "search", {"query": "song", "actorId": "42"})
    assert answer["kind"] == "songs" and [entry["title"] for entry in answer["songs"]] == [f"Song {i}" for i in range(6)]
    assert player.queue == []
    bot.lavalink.get_tracks.assert_awaited_once_with("ytsearch:song")


@pytest.mark.asyncio
async def test_search_recognises_a_playlist_link():
    service, bot, _player = make()
    bot.search_cache = None
    bot.lavalink.get_tracks.return_value = found(*(track(f"S{i}", 2000) for i in range(42)), kind="PLAYLIST", name="Friday")
    answer = await service.handle(1, "search", {"query": "https://example.com/list", "actorId": "42"})
    assert (answer["kind"], answer["name"], answer["count"], answer["duration"]) == ("playlist", "Friday", 42, 84000)
    assert len(answer["songs"]) == 6
    bot.lavalink.get_tracks.assert_awaited_once_with("https://example.com/list")


@pytest.mark.asyncio
async def test_search_shows_only_songs_the_plan_allows_and_an_empty_list_is_no_error():
    service, bot, _player = make()
    bot.search_cache = None
    bot.lavalink.get_tracks.return_value = found(track("A"))
    bot.server_settings.filter_tracks_for_guild = AsyncMock(return_value=([], None, "core"))
    assert (await service.handle(1, "search", {"query": "a", "actorId": "42"}))["songs"] == []


@pytest.mark.asyncio
async def test_search_is_limited_per_person():
    service, bot, _player = make()
    bot.search_cache = None
    bot.lavalink.get_tracks.return_value = found(track("A"))
    for _ in range(SEARCHES):
        await service.handle(1, "search", {"query": "a", "actorId": "42"})
    with pytest.raises(PanelError, match="too_fast") as refused:
        await service.handle(1, "search", {"query": "a", "actorId": "42"})
    assert refused.value.status == 429
    await service.handle(1, "search", {"query": "a", "actorId": "43"})


# ---------------------------------------------------------------- mood
@pytest.mark.asyncio
async def test_mood_joins_and_queues_several_songs():
    service, bot, player = make()
    songs = [SimpleNamespace(**{**vars(track(f"S{i}", 200_000)), "identifier": str(i)}) for i in range(3)]
    bot.lavalink.get_tracks.return_value = found(*songs)
    answer = await service.handle(1, "mood", {"queries": ["lofi", "piano"], "actorId": "42"})
    assert answer["added"] == 3
    assert {entry.requester for entry in player.queue} == {42}
    player.play.assert_awaited_once()


@pytest.mark.asyncio
async def test_mood_without_a_result_says_so():
    service, bot, _player = make()
    bot.lavalink.get_tracks.return_value = found()
    with pytest.raises(PanelError, match="nothing_found"):
        await service.handle(1, "mood", {"queries": ["lofi"]})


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
    later = panel_service.time.monotonic() + panel_service.UNDO_SECONDS + 1
    monkeypatch.setattr(panel_service.time, "monotonic", lambda: later)
    with pytest.raises(PanelError, match="undo_gone"):
        await service.handle(1, "restore", {"undo": token})


@pytest.mark.asyncio
async def test_sorting_refuses_when_the_queue_has_moved_on():
    service, _bot, player = make(queue=[track("A"), track("B")], current=track("Now"))
    with pytest.raises(PanelError, match="queue_changed"):
        await service.handle(1, "move", {"from": 0, "to": 1, "title": "B"})
    assert [entry.title for entry in player.queue] == ["A", "B"]


# ---------------------------------------------------------------- lyrics, sound, channel, label
@pytest.mark.asyncio
async def test_lyrics_come_with_the_time_of_each_line():
    service, bot, _player = make(current=track("A", 180_000))
    bot.lyrics_service.fetch = AsyncMock(return_value={"source": "LRCLIB", "provider_url": "https://l/1", "lines": [{"timestamp": 1200, "text": "First"}]})
    answer = await service.handle(1, "lyrics", {})
    assert answer == {"title": "A", "source": "LRCLIB", "url": "https://l/1", "lines": [{"at": 1200, "text": "First"}]}
    bot.lyrics_service.fetch.assert_awaited_once_with(title="A", artist="A", duration_ms=180_000)
    bot.lyrics_service.fetch = AsyncMock(return_value=None)
    assert (await service.handle(1, "lyrics", {}))["lines"] == []


@pytest.mark.asyncio
async def test_sound_is_set_shown_and_switched_off():
    service, _bot, player = make(current=track("A"))
    stored = {}
    player.store.side_effect = stored.__setitem__
    player.fetch.side_effect = lambda key, default=None: stored.get(key, default)
    player.set_filter, player.remove_filter = AsyncMock(), AsyncMock()
    await service.handle(1, "sound", {"mode": "bass"})
    equalizer = player.set_filter.await_args.args[0]
    assert isinstance(equalizer, lavalink.Equalizer)
    assert len(equalizer.values) == 15 and all(-0.25 <= gain <= 1 for gain in equalizer.values) and equalizer.values[0] > 0
    assert (await service.handle(1, "state", {}))["sound"] == "bass"
    await service.handle(1, "sound", {"mode": "off"})
    player.remove_filter.assert_awaited_once_with(lavalink.Equalizer)
    assert (await service.handle(1, "state", {}))["sound"] == "off"
    with pytest.raises(PanelError, match="invalid_mode"):
        await service.handle(1, "sound", {"mode": "loud"})


def other_channel(connect=True, speak=True):
    return SimpleNamespace(id=12, name="Stage", members=[], permissions_for=MagicMock(return_value=SimpleNamespace(connect=connect, speak=speak)))


@pytest.mark.asyncio
async def test_channel_can_be_changed_while_playing():
    service, bot, _player = make(current=track("A"))
    guild, target = bot.guilds[0], other_channel()
    guild.voice_channels.append(target)
    guild.change_voice_state = AsyncMock()
    await service.handle(1, "channel", {"channelId": "12"})
    guild.change_voice_state.assert_awaited_once_with(channel=target, self_deaf=True)


@pytest.mark.asyncio
async def test_channel_change_is_refused_without_permission_or_channel():
    service, bot, _player = make(current=track("A"))
    bot.guilds[0].voice_channels.append(other_channel(speak=False))
    with pytest.raises(PanelError, match="missing_permission"):
        await service.handle(1, "channel", {"channelId": "12"})
    with pytest.raises(PanelError, match="channel_missing"):
        await service.handle(1, "channel", {"channelId": "13"})


@pytest.mark.asyncio
async def test_label_is_kept_per_server_and_state_survives_without_redis():
    service, bot, _player = make(current=track("A"))
    assert (await service.handle(1, "state", {}))["label"] == "cover"
    await service.handle(1, "label", {"value": "server"})
    assert (await service.handle(1, "state", {}))["label"] == "server"
    with pytest.raises(PanelError, match="invalid_mode"):
        await service.handle(1, "label", {"value": "cat"})
    bot.playlist_service._redis.hget = AsyncMock(side_effect=RedisError)
    assert (await service.handle(1, "state", {}))["label"] == "cover"
