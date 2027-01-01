"""Votes and limits for guests on the website."""

import copy
from types import SimpleNamespace

import pytest
from tests.panel_service_kit import track

from src.services.voting.rules import SongRules
from tests.member_panel_kit import panel, refused


@pytest.mark.asyncio
async def test_a_song_is_put_to_the_vote():
    service, _bot, player = panel(1, 2, 3, add="vote", current=track("A"))
    assert (await service.handle(1, "member-request", {"actorId": "1", "query": "hit"}))["status"] == "vote"
    state = await service.handle(1, "member-state", {"actorId": "2"})
    [vote] = state["votes"]
    assert (vote["label"], vote["missing"], vote["voted"]) == ("Hit", 1, False)
    assert player.queue == []
    assert await service.handle(1, "member-vote", {"actorId": "2", "id": vote["id"]}) == {"missing": 0}
    assert [entry.title for entry in player.queue] == ["Hit"]
    await refused(service, "member-vote", "vote_over", id=vote["id"])


@pytest.mark.asyncio
async def test_votes_for_skipping_count_together_with_discord():
    now = track("A")
    service, _bot, player = panel(1, 2, 3, skip="vote", current=now)
    player.store("skip_votes", (now, {3}))
    assert await service.handle(1, "member-vote", {"actorId": "1"}) == {"missing": 0}
    player.skip.assert_awaited_once()


@pytest.mark.asyncio
async def test_skipping_needs_votes_a_seat_in_the_channel_and_the_right_rule():
    now = track("A")
    service, _bot, player = panel(1, 2, 3, current=now)
    assert await service.handle(1, "member-vote", {"actorId": "1"}) == {"missing": 1}
    assert await service.handle(1, "member-vote", {"actorId": "1"}) == {"missing": 1}
    player.skip.assert_not_awaited()
    state = await service.handle(1, "member-state", {"actorId": "1"})
    assert state["skip"] == {"missing": 1, "voted": True}
    await refused(panel(2, current=now)[0], "member-vote", "join_channel")
    await refused(panel(1, 2, skip="dj", current=now)[0], "member-vote", "skip_dj_only")
    assert (await panel(1, 2, skip="dj", current=now)[0].handle(1, "member-state", {"actorId": "1"}))["skip"] is None


@pytest.mark.asyncio
async def test_limits_count_for_members_and_length_for_everyone():
    limits = SongRules(max_ms=5 * 60_000, per_person=1)
    mine = copy.copy(track("Mine"))
    mine.requester = 1
    service, bot, player = panel(1, 2, rules=limits, current=track("A"), queue=[mine])
    await refused(service, "member-request", "person_limit", query="hit")
    bot.lavalink.get_tracks.return_value = SimpleNamespace(load_type="search", tracks=[track("Mix", 60 * 60_000)])
    await refused(service, "member-request", "song_too_long", query="mix")
    await refused(service, "play", "song_too_long", query="mix")
