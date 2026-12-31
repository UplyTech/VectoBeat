"""After a restart the music goes on where it was."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services.comeback_service import Comeback
from tests.session_world import BOT, Player, World, song


class NewPlayer(Player):
    """What the bot has after joining: nothing yet."""

    def __init__(self):
        super().__init__()
        self.current, self.queue, self.volume, self.text_channel_id = None, [], 100, None

    async def play(self, track, start_time=0):
        self.current, self.position = track, start_time


@pytest.fixture
def world(tmp_path):
    return World(tmp_path)


async def restart(world):
    """Save like at the end, and return the service of the next process."""
    before = Comeback(world.bot)
    await before.save_all()
    await before.close()
    await before.forget(1)  # the voice channel is left while closing
    players = {}
    world.voice.connect = AsyncMock(side_effect=lambda **_: players.setdefault(1, NewPlayer()))
    world.bot.lavalink.player_manager = SimpleNamespace(get=players.get, players=players)
    world.bot.guilds = [world.guild]
    world.bot.troubles = SimpleNamespace(note=AsyncMock())
    return Comeback(world.bot), players


@pytest.mark.asyncio
async def test_song_place_queue_and_volume_are_back(world):
    world.player.volume, world.player.loop, world.player.position = 60, 2, 73_000
    quiet = {"base": 100, "set": 60, "reasons": {"night": 60}}
    world.player.store("auto_volume", quiet)
    service, players = await restart(world)
    assert await service.restore_all() == 1
    player = players[1]
    assert (player.current.title, player.position, player.current.requester) == ("Song", 73_000, 7)
    assert [entry.title for entry in player.queue] == ["Two", "Three", "Four", "Five"]
    assert (player.volume, player.loop, player.paused, player.text_channel_id) == (60, 2, False, 20)
    assert player.fetch("auto_volume") == quiet
    assert "Song" in world.bot.troubles.note.await_args.args[2]
    assert player.current.extra["continues"]  # not a new song for the statistics


@pytest.mark.asyncio
async def test_a_pause_stays_but_not_one_because_the_channel_was_empty(world):
    world.player.paused = True
    service, players = await restart(world)
    await service.restore_all()
    assert players[1].paused
    world.player.store("paused_alone", True)
    world.bot.lavalink.player_manager = SimpleNamespace(get=lambda _guild: world.player, players={1: world.player})
    service, players = await restart(world)
    await service.restore_all()
    assert not players[1].paused


@pytest.mark.asyncio
async def test_nobody_there_means_it_stays_away(world):
    service, players = await restart(world)
    world.voice.voice_states = {}
    assert await service.restore_all() == 0
    assert not players and not world.redis.keys.get("player:now:1")


@pytest.mark.asyncio
async def test_around_the_clock_it_comes_back_to_an_empty_channel(tmp_path):
    world = World(tmp_path, tier="starter", stayConnected=True)
    service, players = await restart(world)
    world.voice.voice_states = {BOT: object()}
    assert await service.restore_all() == 1 and players[1].current


@pytest.mark.asyncio
async def test_what_has_ended_does_not_come_back(world):
    service = Comeback(world.bot)
    await service.save_all()
    assert world.redis.ttl["player:now:1"] == 15 * 60
    world.player.current = None
    await service.save_all()
    assert "player:now:1" not in world.redis.keys and "player:queue:1" not in world.redis.keys


@pytest.mark.asyncio
async def test_the_queue_is_only_written_when_it_changed(world):
    service, written = Comeback(world.bot), []
    original = world.redis.set

    async def count(key, *rest, **more):
        written.append(key)
        return await original(key, *rest, **more)
    world.redis.set = count
    await service.save_all()
    await service.save_all()
    world.player.queue.append(song("Six"))
    await service.save_all()
    assert written.count("player:queue:1") == 2 and written.count("player:now:1") == 3


@pytest.mark.asyncio
async def test_a_quiz_is_not_kept(world):
    world.player.store("quiz", object())
    await Comeback(world.bot).save_all()
    assert not [key for key in world.redis.keys if key.startswith("player:")]
