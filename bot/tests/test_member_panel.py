"""What ordinary members may do on the website, and the rules for songs in the panel."""

import copy
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.services.member_panel_service import MemberPanelService
from src.services.panel_service import PanelError
from src.services.song_rules import SongRules
from tests.test_panel_service import make, track

BOT = 99


def panel(*people, access="take_part", add="everyone", skip="everyone", dj=False, member=True, rules=SongRules(), **options):
    _base, bot, player = make(**options)
    data = {}
    player.store.side_effect = data.__setitem__
    player.fetch.side_effect = lambda key, default=None: data.get(key, default)
    channel = SimpleNamespace(id=11, name="Living room", members=[], voice_states={user: object() for user in (*people, BOT)})
    guild = bot.guilds[0]
    guild.voice_channels = [channel]
    guild.get_channel.side_effect = lambda _id: channel
    guild.get_member.return_value = None
    gone = discord.NotFound(MagicMock(status=404), "unknown")
    guild.fetch_member = AsyncMock(return_value=MagicMock(id=1, display_name="Mia")) if member else AsyncMock(side_effect=gone)
    guild.query_members = AsyncMock(side_effect=lambda user_ids, **_: [SimpleNamespace(id=user, bot=user == BOT) for user in user_ids])
    bot.user = SimpleNamespace(id=BOT)
    bot.server_settings.member_access = AsyncMock(return_value=access)
    bot.server_settings.add_mode = AsyncMock(return_value=add)
    bot.server_settings.skip_mode = AsyncMock(return_value=skip)
    bot.server_settings.song_rules = AsyncMock(return_value=rules)
    bot.dj_permissions.is_dj.return_value = dj
    bot.dj_permissions.has_access.return_value = True
    bot.server_settings.check_queue_capacity.return_value = SimpleNamespace(allowed=True, remaining=9)
    bot.lavalink.get_tracks.return_value = SimpleNamespace(load_type="search", tracks=[track("Hit")])
    return MemberPanelService(bot), bot, player


async def refused(service, action, code, **data):
    with pytest.raises(PanelError, match=code):
        await service.handle(1, action, {"actorId": "1", **data})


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
