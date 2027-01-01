"""/voteskip: more than half of the listeners decide, DJs and admins skip at once."""

from types import SimpleNamespace

import pytest

from src.events.music_events import MusicEvents
from tests.voteskip_kit import BOT_ID, Server


@pytest.mark.asyncio
@pytest.mark.parametrize("listeners, needed", [(1, 1), (2, 2), (3, 2), (4, 3), (5, 3)])
async def test_more_than_half_of_the_listeners_are_needed(tmp_path, listeners, needed):
    server = Server(tmp_path, *range(1, listeners + 1), bots=(BOT_ID, 98))
    for user in range(1, needed):
        await server.vote(user)
        assert server.player.skips == 0
    await server.vote(needed)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_reply_is_public_and_shows_the_missing_votes(tmp_path):
    server = Server(tmp_path, 1, 2, 3, 4)
    answer = await server.vote(1)
    assert not answer.get("ephemeral")
    assert "2 more votes are needed." in answer["view"].embed.description
    assert answer["view"].skip_too.label == "Skip too"
    assert "1 more vote is needed." in (await server.vote(2))["view"].embed.description


@pytest.mark.asyncio
async def test_button_counts_and_skips(tmp_path):
    server = Server(tmp_path, 1, 2, 3, 4)
    view = (await server.vote(1))["view"]

    inter = await server.press(view, 2)
    assert "1 more vote is needed." in inter.response.edit_message.await_args.kwargs["view"].embed.description
    inter = await server.press(view, 3)
    assert server.player.skips == 1
    answer = inter.response.edit_message.await_args.kwargs
    assert answer["view"].embed.title == "Skipped" and not answer["view"].children


@pytest.mark.asyncio
async def test_nobody_votes_twice(tmp_path):
    server = Server(tmp_path, 1, 2, 3)
    view = (await server.vote(1))["view"]
    answer = await server.vote(1, locale="de")
    assert answer["ephemeral"] is True
    assert "Du hast schon abgestimmt." in answer["view"].embed.description
    inter = await server.press(view, 1)
    assert inter.response.send_message.await_args.kwargs["ephemeral"] is True
    assert server.player.skips == 0


@pytest.mark.asyncio
async def test_votes_count_for_the_current_song_only(tmp_path):
    server = Server(tmp_path, 1, 2, 3)
    view = (await server.vote(1))["view"]
    await server.player.skip()
    inter = await server.press(view, 2)
    assert inter.response.edit_message.await_args.kwargs["view"].children == []
    assert inter.followup.send.await_args.kwargs["ephemeral"] is True
    await server.vote(2)
    assert server.player.skips == 1  # only the one above


@pytest.mark.asyncio
async def test_a_repeated_song_starts_without_votes(tmp_path):
    """The queue on repeat plays the same track object again."""
    server = Server(tmp_path, 1, 2, 3)
    await server.vote(1)
    server.player.store("suppress_next_announcement", True)
    events = SimpleNamespace(bot=server.bot)
    await MusicEvents.on_track_start(events, SimpleNamespace(player=server.player, track=server.player.current))
    await server.vote(2)
    assert server.player.skips == 0
