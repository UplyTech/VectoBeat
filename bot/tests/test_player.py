"""Skipping with a real player, only the connection to the music server is replaced."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import lavalink
import pytest

from src.commands.music_controls import MusicControls
from src.services.lavalink_service import VectoPlayer
from tests.test_panel_service import make


def _track(title):
    info = {
        "identifier": title, "isSeekable": True, "author": "A", "length": 1000, "isStream": False,
        "title": title, "uri": None, "sourceName": "youtube", "position": 0,
    }
    return lavalink.AudioTrack({"encoded": title, "info": info, "pluginInfo": {}, "userData": {}}, 7)


def _player(loop, *queue):
    node = MagicMock()
    node.update_player = AsyncMock(return_value={"paused": False, "volume": 100})
    player = VectoPlayer(1, node)
    player.channel_id, player.current, player.loop = 10, _track("A"), loop
    player.queue = [_track(title) for title in queue]
    return player


def _titles(player):
    if player._next:  # the music server confirms the start of a song
        player.current, player._next = player._next, None
    return player.current and player.current.title, [track.title for track in player.queue]


@pytest.mark.asyncio
@pytest.mark.parametrize("loop, expected", [(0, ("B", ["C"])), (1, ("B", ["C"])), (2, ("B", ["C", "A"]))])
async def test_skip_plays_the_next_song_and_keeps_the_repeat_mode(loop, expected):
    player = _player(loop, "B", "C")
    await player.skip()
    assert _titles(player) == expected
    assert player.loop == loop


@pytest.mark.asyncio
async def test_a_second_wish_does_not_replace_a_song_that_is_just_starting():
    """Lavalink confirms the start a moment later. Until then ``current`` is still empty."""
    player = _player(0, "B")
    player.current = None
    assert not player.starting
    await player.play()
    assert player.current is None and player.starting
    player.current, player._next = player._next, None
    assert not player.starting


@pytest.mark.asyncio
async def test_the_new_song_repeats():
    player = _player(1, "B", "C")
    await player.skip()
    assert _titles(player) == ("B", ["C"])
    await player.play()  # what happens at the end of a song
    assert _titles(player) == ("B", ["C"])


@pytest.mark.asyncio
async def test_skipping_the_last_song_on_repeat_stops():
    player = _player(1)
    await player.skip()
    assert _titles(player) == (None, [])
    assert player.loop == 1


@pytest.mark.asyncio
async def test_repeat_survives_a_failed_skip():
    player = _player(1, "B")
    player.node.update_player.side_effect = RuntimeError
    with pytest.raises(RuntimeError):
        await player.skip()
    assert player.loop == 1


@pytest.mark.asyncio
async def test_repeat_mode_chosen_during_a_skip_is_kept():
    player = _player(1, "B")

    async def slow(**_):
        await asyncio.sleep(0)
        player.loop = 2
        return {"paused": False, "volume": 100}

    player.node.update_player = slow
    await player.skip()
    assert player.loop == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("way", ["skip", "voteskip", "panel"])
async def test_every_way_to_skip_leaves_the_repeated_song(way):
    player = _player(1, "B")
    if way == "panel":
        service, bot, _ = make()
        bot.lavalink.player_manager.get.return_value = player
        await service.handle(1, "skip", {})
    else:
        bot = SimpleNamespace(lavalink=SimpleNamespace(player_manager=SimpleNamespace(get=lambda _guild: player)))
        cog = MusicControls(bot)
        inter = MagicMock(guild=MagicMock(id=1), client=bot, locale="en-US", guild_locale="en-US")
        inter.response.send_message = AsyncMock()
        if way == "skip":
            await cog.skip.callback(cog, inter)
        else:
            await cog._skip_by_vote(inter, player, player.current, None, action="voteskip")
    assert _titles(player) == ("B", [])
    assert player.loop == 1
