"""Further bots: one per voice channel, all of them behave like VectoBeat."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.services import seats
from src.services.comeback_service import Comeback
from src.services.extra_bots import RIGHTS, ExtraBot, ExtraBots
from src.services.lavalink_service import MusicClient
from src.services.panel_errors import PanelError
from tests.session_world import BOT, Player, World, song
from tests.test_panel_service import make

MAIN = 99


def client_with(players):
    return SimpleNamespace(player_manager=SimpleNamespace(get=lambda guild_id: players.get(guild_id), players=players))


class Extra:
    """A further bot without Discord."""

    may_join, player = ExtraBot.may_join, ExtraBot.player

    def __init__(self, number, channels=(10, 11, 12), on_server=True):
        self.number, self.players = number, {}
        self.user = SimpleNamespace(id=100 + number, display_name=f"VectoBeat {number}")
        self.lavalink = client_with(self.players)
        self.guild = SimpleNamespace(id=1, me=f"me{number}", voice_client=None, get_channel=lambda ident: self.channels.get(ident))
        self.channels = {ident: SimpleNamespace(id=ident, guild=self.guild, permissions_for=lambda _me: RIGHTS) for ident in channels}
        self.on_server = on_server
        self.session = SimpleNamespace(messages=SimpleNamespace(owns=AsyncMock(return_value=False)))
        self.invite = f"https://discord.test/{number}"

    def get_guild(self, _guild_id):
        return self.guild if self.on_server else None

    def play_in(self, channel_id):
        self.players[1] = SimpleNamespace(guild_id=1, is_connected=True, channel_id=channel_id, paused=False, current=song("Elsewhere"), fetch=lambda _key: None)


def team(*bots, main_in=None, plan="pro"):
    main = SimpleNamespace(server_settings=SimpleNamespace(known_tier=lambda _guild_id: plan), user=SimpleNamespace(id=MAIN, display_name="VectoBeat"), lavalink=client_with({}))
    main.extras = ExtraBots(main, [], [])
    main.extras.bots = list(bots)
    if main_in:
        main.lavalink.player_manager.players[1] = SimpleNamespace(is_connected=True, channel_id=main_in, paused=False, current=song(), fetch=lambda _key: None)
    return main, main.extras


GUILD = SimpleNamespace(id=1)


# ---------------------------------------------------------------------- who plays
def test_the_first_channel_gets_vectobeat_and_the_second_a_further_bot():
    two, three = Extra(2), Extra(3)
    _main, bots = team(two, three)
    assert bots.pick(GUILD, 10, starting=True) is None
    _main, bots = team(two, three, main_in=10)
    assert bots.pick(GUILD, 10, starting=True) is None  # it is already there
    assert bots.pick(GUILD, 11, starting=True) is two
    two.play_in(11)
    assert bots.pick(GUILD, 12, starting=True) is three
    three.play_in(12)
    assert bots.pick(GUILD, 13, starting=True) is None  # nobody is left


@pytest.mark.parametrize("plan, comes", [("free", False), ("starter", False), ("pro", True), ("enterprise", True), (None, True)])
def test_further_bots_come_with_pro(plan, comes):
    two = Extra(2)
    _main, bots = team(two, main_in=10, plan=plan)
    assert (bots.pick(GUILD, 11, starting=True) is two) is comes
    assert [row["locked"] for row in bots.board(GUILD)] == [False, not comes]
    two.play_in(11)  # the evening goes on after a change of the plan
    assert bots.pick(GUILD, 11) is two and not bots.board(GUILD)[1]["locked"]


def test_a_command_goes_to_the_bot_in_the_own_channel():
    two = Extra(2)
    two.play_in(11)
    _main, bots = team(two, main_in=10)
    assert bots.pick(GUILD, 11) is two
    assert bots.pick(GUILD, 10) is None and bots.pick(GUILD, None) is None
    _main, bots = team(two)
    assert bots.pick(GUILD, None) is two  # the only one that plays


@pytest.mark.parametrize("extra", [Extra(2, on_server=False), Extra(2, channels=(10,))])
def test_a_bot_that_cannot_come_is_left_out(extra):
    _main, bots = team(extra, main_in=10)
    assert bots.pick(GUILD, 11, starting=True) is None


def test_two_people_at_the_same_moment_get_two_bots():
    two, three = Extra(2), Extra(3)
    _main, bots = team(two, three, main_in=10)
    assert bots.pick(GUILD, 11, starting=True, reserve=True) is two
    assert bots.pick(GUILD, 12, starting=True, reserve=True) is three
    assert bots.pick(GUILD, 11, starting=True, reserve=True) is two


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
    from src.services.song_rules import listeners_of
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


# ---------------------------------------------------------------------- the Control Panel
@pytest.mark.asyncio
async def test_the_panel_steers_the_chosen_bot():
    service, bot, player = make(current=song("Main"))
    two = Extra(2)
    two.play_in(12)
    second = two.players[1]
    second.set_pause = AsyncMock()
    bot.extras = ExtraBots(bot, [], [])
    bot.extras.bots = [two]
    plain = bot.lavalink
    type(bot).lavalink = property(lambda _bot: seats.current().lavalink if seats.current() else plain)
    await service.handle(1, "pause", {"player": 2})
    second.set_pause.assert_awaited_once_with(True)
    player.set_pause.assert_not_awaited()
    rows = (await service.handle(1, "state", {}))["players"]
    assert [(row["number"], row["channelId"], row["song"]) for row in rows] == [(1, "11", "Main"), (2, "12", "Elsewhere")]
    assert rows[1]["invite"].endswith("&guild_id=1")
    with pytest.raises(PanelError, match="extra_bot_gone"):
        await service.handle(1, "pause", {"player": 7})


# ---------------------------------------------------------------------- starting
@pytest.mark.asyncio
async def test_a_wrong_token_does_not_stop_the_others(monkeypatch):
    ended = AsyncMock()

    async def begin(self, token, _nodes):
        if token == "wrong":
            raise discord.LoginFailure("no")

    monkeypatch.setattr(ExtraBot, "begin", begin)
    monkeypatch.setattr(ExtraBot, "finish", ended)
    main = MagicMock()
    bots = ExtraBots(main, ["wrong", "right", "right"], [])
    await bots.start()
    await bots._task
    assert [extra.number for extra in bots.bots] == [3]
    ended.assert_awaited_once()


@pytest.mark.asyncio
async def test_no_tokens_no_further_bots():
    bots = ExtraBots(MagicMock(), [], [])
    await bots.start()
    assert bots._task is None and bots.bots == []


def test_the_real_client_wants_no_messages_and_no_members():
    extra = ExtraBot(MagicMock(), 2)
    assert {name for name, on in extra.intents if on} == {"guilds", "voice_states"}
    assert BOT and "scope=bot" in extra.invite and "applications.commands" not in extra.invite
