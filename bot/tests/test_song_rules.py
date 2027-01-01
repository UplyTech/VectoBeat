"""Who may add and sort, how long songs may be, and how many one person may queue."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.configs.sections.services import ControlPanelAPIConfig
from src.services import song_rules
from src.services.voting import votes
from src.services.voting import common as voting_common
from src.services.voting import rules as voting_rules
from src.services.server_settings.states import GuildSettingsState
from src.services.server_settings_service import ServerSettingsService
from src.services.voting.rules import SongRules
from tests.voteskip_kit import BOT_ID, DJ_ROLE, Server


def song(title, minutes=3, requester=None):
    return SimpleNamespace(title=title, author="A", duration=minutes * 60_000, requester=requester)


def settings(tier="pro", **stored):
    service = ServerSettingsService(ControlPanelAPIConfig(enabled=False))
    service.get_settings = AsyncMock(return_value=GuildSettingsState(tier, stored, None))
    return service


@pytest.mark.asyncio
@pytest.mark.parametrize("stored, add, sort", [
    ({}, "everyone", "auto"),
    ({"collaborativeQueue": False}, "auto", "auto"),
    ({"addMode": "vote", "sortMode": "dj"}, "vote", "dj"),
    ({"addMode": "nonsense", "sortMode": 5}, "everyone", "auto"),
])
async def test_rules_are_read_from_the_settings(stored, add, sort):
    service = settings(**stored)
    assert (await service.add_mode(1), await service.sort_mode(1)) == (add, sort)


@pytest.mark.asyncio
@pytest.mark.parametrize("tier, minutes, expected", [
    ("free", 0, 10), ("free", 5, 5), ("free", 60, 10), ("starter", 0, 12), ("pro", 0, None), ("pro", 90, 90), ("pro", "x", None),
])
async def test_the_shorter_of_plan_and_setting_counts(tier, minutes, expected):
    rules = await settings(tier, maxSongMinutes=minutes, songsPerPerson=3).song_rules(1)
    assert rules == SongRules(max_ms=expected and expected * 60_000, per_person=3)


def test_long_songs_and_songs_over_the_limit_are_left_out():
    rules = SongRules(max_ms=10 * 60_000, per_person=2)
    queue = [song("old", requester=7), song("other", requester=8)]
    new = [song("mix", 60), song("a"), song("b")]
    accepted, too_long, over = rules.pick(new, queue, 7)
    assert ([entry.title for entry in accepted], too_long, over) == (["a"], 1, 1)
    accepted, too_long, over = rules.pick(new, queue, 7, unlimited=True)
    assert ([entry.title for entry in accepted], too_long, over) == (["a", "b"], 1, 0)


@pytest.mark.asyncio
async def test_a_vote_runs_once_when_more_than_half_agree(tmp_path):
    player = Server(tmp_path, 1, 2, 3).player
    run = AsyncMock()
    proposal = votes.propose(player, "add", "Song", 1, run)
    assert await votes.vote(player, proposal.id, 1, {1, 2, 3}) == (1, False)
    assert await votes.vote(player, proposal.id, 1, {1, 2, 3}) == (1, True)
    run.assert_not_awaited()
    assert await votes.vote(player, proposal.id, 2, {1, 2, 3}) == (0, False)
    run.assert_awaited_once()
    assert await votes.vote(player, proposal.id, 3, {1, 2, 3}) is None


@pytest.mark.asyncio
async def test_votes_of_people_who_left_do_not_count_and_old_votes_end(tmp_path, monkeypatch):
    player = Server(tmp_path, 1, 2, 3).player
    run = AsyncMock()
    proposal = votes.propose(player, "add", "Song", 1, run)
    await votes.vote(player, proposal.id, 9, {9, 2, 3})
    assert await votes.vote(player, proposal.id, 2, {2, 3, 4}) == (1, False)
    monkeypatch.setattr("time.monotonic", lambda: proposal.ends + 1)
    assert votes.open_votes(player) == {}
    assert await votes.vote(player, proposal.id, 3, {2, 3, 4}) is None


@pytest.mark.asyncio
async def test_only_the_newest_votes_stay_open(tmp_path):
    player = Server(tmp_path, 1).player
    for number in range(voting_common.OPEN_VOTES + 2):
        votes.propose(player, "add", str(number), 1, AsyncMock())
    assert [entry.label for entry in votes.open_votes(player).values()] == [str(n) for n in range(2, voting_common.OPEN_VOTES + 2)]


@pytest.mark.asyncio
@pytest.mark.parametrize("mode, roles, admin, expected", [
    ("everyone", (), False, "yes"),
    ("dj", (), False, "dj"),
    ("dj", (DJ_ROLE,), False, "yes"),
    ("vote", (), False, "vote"),
    ("vote", (), True, "yes"),
])
async def test_who_is_let_through(tmp_path, mode, roles, admin, expected):
    server = Server(tmp_path, 1, 2)
    member = server.interaction(1, roles=roles, admin=admin).user
    assert voting_rules.verdict(server.bot, 1, member, mode) == expected


@pytest.mark.asyncio
async def test_the_button_adds_the_song_once_enough_agree(tmp_path):
    server = Server(tmp_path, 1, 2, 3, bots=(BOT_ID, 98))
    run = AsyncMock()
    inter = server.interaction(1)
    await song_rules.ask_listeners(server.bot, inter, server.player, "add", "**Song**", run)
    answer = inter.response.send_message.await_args.kwargs
    assert "1 more vote is needed." in answer["view"].embed.description
    voter = server.interaction(2)
    await answer["view"].agree.callback(voter)
    run.assert_awaited_once()
    assert voter.response.edit_message.await_args.kwargs["view"].children == []


@pytest.mark.asyncio
async def test_only_listeners_may_vote_and_someone_alone_decides(tmp_path):
    server = Server(tmp_path, 1)
    run = AsyncMock()
    outside = server.interaction(5)
    await song_rules.ask_listeners(server.bot, outside, server.player, "sort", "x", run)
    assert outside.response.send_message.await_args.kwargs["view"].text == "Join my voice channel to vote."
    run.assert_not_awaited()
    await song_rules.ask_listeners(server.bot, server.interaction(1), server.player, "sort", "x", run)
    run.assert_awaited_once()
