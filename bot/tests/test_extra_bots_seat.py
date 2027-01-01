"""Every bot keeps its own place."""

import asyncio
from types import SimpleNamespace

import pytest
from tests.extra_bots_kit import Extra, GUILD, MAIN, team
from tests.session_world import Player, World, song

from src.services import seats
from src.services.comeback_service import Comeback
from src.services.lavalink.client import MusicClient


# ---------------------------------------------------------------------- the seat
def test_without_further_bots_nothing_changes():
    bot = SimpleNamespace(user=SimpleNamespace(id=MAIN))
    seats.choose(bot, SimpleNamespace(guild=GUILD, user=None))
    seats.start_in(bot, GUILD, None)
    assert seats.current() is None and seats.own_ids(bot) == {MAIN} and seats.place(1) == 1


def test_the_attributes_of_the_bot_follow_the_seat():
    class Bot:
        session = seats.Seated()

    bot = Bot()
    assert not hasattr(bot, "session")
    bot.session = "main"
    two = SimpleNamespace(number=2, session="two")
    with seats.acting(two):
        assert (bot.session, seats.place(1)) == ("two", "1:2")
    assert bot.session == "main"


@pytest.mark.asyncio
async def test_events_of_a_player_run_in_its_seat():
    client, two, heard = MusicClient(1), SimpleNamespace(number=2), []
    client.seat = two

    async def hook(_event):
        heard.append(seats.current())

    client.add_event_hook(hook)
    client._dispatch_event(SimpleNamespace())
    await asyncio.sleep(0.01)
    assert heard == [two] and seats.current() is None


@pytest.mark.asyncio
async def test_each_bot_comes_back_to_its_own_place(tmp_path):
    world = World(tmp_path)
    comeback = Comeback(world.bot)
    await comeback.save(world.player)
    second = Player()
    second.current = song("Second channel")
    with seats.acting(SimpleNamespace(number=2)):
        await comeback.save(second)
    assert {key for key in world.redis.keys if key.startswith("player:now")} == {"player:now:1", "player:now:1:2"}


@pytest.mark.asyncio
async def test_further_bots_are_no_listeners(tmp_path):
    from src.services.voting.votes import listeners_of
    world = World(tmp_path, people=(7,))
    two = Extra(2)
    two.user.id = 55  # below 90, the test world would take it for a person
    world.bot.extras = SimpleNamespace(bots=[two])
    world.voice.voice_states[55] = object()
    assert await listeners_of(world.bot, world.guild, world.voice, world.player) == {7}


@pytest.mark.asyncio
async def test_a_button_belongs_to_the_bot_of_its_message():
    two = Extra(2)
    main, _bots = team(two, main_in=10)
    inter = SimpleNamespace(guild=GUILD, message=SimpleNamespace(id=5))
    await seats.choose_by_message(main, inter)
    assert seats.current() is None
    two.session.messages.owns.return_value = True
    await seats.choose_by_message(main, inter)
    assert seats.current() is two
    seats.take(None)


@pytest.mark.asyncio
async def test_only_vectobeat_invites_in_the_music_channel(tmp_path):
    world = World(tmp_path)
    world.bot.profile_manager.get(1).music_channel_id = "21"
    with seats.acting(SimpleNamespace(number=2, get_guild=lambda _id: world.guild)):
        await world.session.messages.idle(1)
    assert not world.music.messages
    await world.session.messages.idle(1)
    assert len(world.music.messages) == 1
