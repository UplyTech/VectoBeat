"""What ordinary members may do on the website, and the rules for songs in the panel."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from tests.panel_service_kit import track

from tests.member_panel_kit import panel, refused


@pytest.mark.asyncio
async def test_nothing_is_open_until_the_owner_says_so():
    service, *_ = panel(1, access="none")
    for action in ("member-state", "member-lyrics", "member-request", "member-vote"):
        await refused(service, action, "members_off", query="hit")


@pytest.mark.asyncio
async def test_whoever_may_look_may_read_the_lyrics():
    service, bot, _player = panel(1, access="look", current=track("A"))
    bot.lyrics_service.fetch = AsyncMock(return_value={"source": "LRCLIB", "provider_url": "https://lrclib.net", "lines": [{"timestamp": 900, "text": "La"}]})
    lyrics = await service.handle(1, "member-lyrics", {"actorId": "1"})
    assert lyrics["lines"] == [{"at": 900, "text": "La"}]


@pytest.mark.asyncio
async def test_looking_is_not_taking_part():
    service, *_ = panel(1, 2, access="look", current=track("A"), queue=[track("B")])
    state = await service.handle(1, "member-state", {"actorId": "1"})
    assert state["nowPlaying"]["title"] == "A" and [entry["title"] for entry in state["queue"]] == ["B"]
    assert state["mayRequest"] is state["mayVote"] is False
    await refused(service, "member-request", "members_look_only", query="hit")
    await refused(service, "member-vote", "members_look_only")


@pytest.mark.asyncio
async def test_people_who_are_not_on_the_server_see_nothing():
    service, *_ = panel(1, member=False)
    await refused(service, "member-state", "not_a_member")


@pytest.mark.asyncio
async def test_no_ids_of_other_people_leave_the_bot():
    service, *_ = panel(1, 2, current=track("A"), queue=[track("B")])
    state = await service.handle(1, "member-state", {"actorId": "1"})
    assert "requester" not in state["nowPlaying"] and "requester" not in state["queue"][0]


@pytest.mark.asyncio
async def test_a_member_adds_one_song():
    service, bot, player = panel(1, 2, current=track("A"))
    assert await service.handle(1, "member-request", {"actorId": "1", "query": "hit"}) == {"status": "added", "title": "Hit"}
    assert [entry.requester for entry in player.queue] == [1]


@pytest.mark.asyncio
async def test_a_request_needs_a_voice_channel_and_no_whole_playlists():
    service, bot, player = panel(2, current=track("A"))
    await refused(service, "member-request", "join_voice", query="hit")
    service, bot, player = panel(1, current=track("A"))
    bot.lavalink.get_tracks.return_value = SimpleNamespace(load_type="playlist", tracks=[track("One"), track("Two")])
    await service.handle(1, "member-request", {"actorId": "1", "query": "https://example.com/list"})
    assert [entry.title for entry in player.queue] == ["One"]


@pytest.mark.asyncio
@pytest.mark.parametrize("dj, code", [(False, "add_dj_only"), (True, None)])
async def test_the_rule_for_adding_holds_here_too(dj, code):
    service, _bot, player = panel(1, 2, add="dj", dj=dj, current=track("A"))
    if code:
        await refused(service, "member-request", code, query="hit")
    else:
        await service.handle(1, "member-request", {"actorId": "1", "query": "hit"})
    assert len(player.queue) == (0 if code else 1)
