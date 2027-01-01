"""What the player page of the Control Panel can do beyond play and skip."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from tests.panel_service_kit import make, track

from src.services.panel.common import SEARCHES
from src.services.panel_service import PanelError
from tests.panel_player_kit import found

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
