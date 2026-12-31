"""Empty voice channel, status of the voice channel, end of an evening, favourites."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest

from src.services.favorites_service import LIMIT
from src.services.panel_errors import PanelError
from src.views.evening_view import SaveEvening
from tests.session_world import BOT, World, http_error, song


@pytest.fixture
def world(tmp_path):
    return World(tmp_path)


async def play(world, *titles):
    for title in titles:
        world.player.current = song(title)
        await world.session.started(world.player, world.player.current)
    world.session.messages.close()


# ------------------------------------------------------------------ empty voice channel
@pytest.mark.asyncio
async def test_alone_it_pauses_and_goes_on_when_somebody_returns(world):
    world.voice.voice_states = {BOT: object(), 95: object()}  # 95 is another bot
    await world.session.empty.check(1)
    assert world.player.paused and 1 in world.session.empty._timers
    world.voice.voice_states[7] = object()
    await world.session.empty.check(1)
    assert not world.player.paused and 1 not in world.session.empty._timers
    world.voice_client.disconnect.assert_not_awaited()


@pytest.mark.asyncio
async def test_a_pause_by_a_person_stays(world):
    world.player.paused = True
    world.voice.voice_states = {BOT: object()}
    await world.session.empty.check(1)
    world.voice.voice_states[7] = object()
    await world.session.empty.check(1)
    assert world.player.paused


@pytest.mark.asyncio
@pytest.mark.parametrize("alone", [True, False])
async def test_it_leaves_after_a_while(world, monkeypatch, alone):
    monkeypatch.setattr("src.services.empty_channel_service.MINUTE", 0.001)
    if alone:
        world.voice.voice_states = {BOT: object()}
    else:
        world.player.current = None  # people, but no music
    await world.session.empty.check(1)
    await world.session.empty._timers[1]
    world.voice_client.disconnect.assert_awaited_once()


@pytest.mark.asyncio
async def test_around_the_clock_it_stays_and_plays(world):
    world.configure("starter", stayConnected=True)
    world.voice.voice_states = {BOT: object()}
    await world.session.empty.check(1)
    assert not world.player.paused and not world.session.empty._timers


# ------------------------------------------------------------------ status of the voice channel
@pytest.mark.asyncio
async def test_status_only_if_switched_on(world):
    await play(world, "One")
    world.voice.edit.assert_not_awaited()
    world.configure(channelStatus=True)
    await play(world, "Two")
    world.voice.edit.assert_awaited_once_with(status="Two")
    await world.session.over(world.player)
    assert world.voice.edit.await_args.kwargs == {"status": None}


@pytest.mark.asyncio
async def test_a_missing_right_is_explained_once(world):
    world.configure(channelStatus=True, playerMessage="on_request")
    world.rights = discord.Permissions(connect=True)
    await play(world, "One", "Two")
    world.voice.edit.assert_not_awaited()
    assert len(world.text.messages) == 1 and "Set Voice Channel Status" in world.text.text()


# ------------------------------------------------------------------ end of an evening
@pytest.mark.asyncio
async def test_summary_after_five_songs(world):
    await play(world, "A", "B", "B", "C", "D")
    await world.session.over(world.player)
    text = world.text.text()
    assert "That was your evening" in text and "5 songs" in text and "**B**" in text and "2" in text
    button = world.text.buttons()[0]
    assert button.label == "Save as playlist" and SaveEvening.__discord_ui_compiled_template__.fullmatch(button.custom_id)
    await world.session.over(world.player)
    assert len(world.text.messages) == 1  # once per evening


@pytest.mark.asyncio
@pytest.mark.parametrize("setting, songs, expected", [("summary", 4, None), ("silent", 6, None), ("goodbye", 5, "That's it for today. See you next time!")])
async def test_short_evenings_and_the_other_choices(world, setting, songs, expected):
    world.configure(eveningSummary=setting)
    await play(world, *(f"S{number}" for number in range(songs)))
    await world.session.over(world.player)
    assert (world.text.text() if world.text.messages else None) == expected


@pytest.mark.asyncio
async def test_saving_the_evening_needs_the_right_and_the_plan(world):
    library = SimpleNamespace(from_evening=AsyncMock(return_value={"title": "Evening", "count": 5}))
    world.bot.panel.library = library
    member = SimpleNamespace(id=7, guild_permissions=discord.Permissions())
    inter = SimpleNamespace(
        client=world.bot, guild=world.guild, user=member, locale="en-US", guild_locale="en-US",
        response=SimpleNamespace(is_done=lambda: False, send_message=AsyncMock(), defer=AsyncMock()), followup=SimpleNamespace(send=AsyncMock()))
    button = SaveEvening(1_700_000_000, 1_700_010_000, "en")
    await button.callback(inter)
    library.from_evening.assert_not_awaited()
    assert "Manage Server" in inter.response.send_message.await_args.kwargs["view"].text
    member.guild_permissions = discord.Permissions(manage_guild=True)
    await button.callback(inter)
    data = library.from_evening.await_args.args[1]
    assert data["from"].startswith("2023-11-14T22:12:20") and data["actorId"] == "7" and data["name"].startswith("Evening")
    assert "5 songs" in inter.followup.send.await_args.kwargs["view"].text
    library.from_evening.side_effect = PanelError("playlist_limit")
    await button.callback(inter)
    assert "plan" in inter.followup.send.await_args.kwargs["view"].text


# ------------------------------------------------------------------ favourites
@pytest.mark.asyncio
async def test_favourites_belong_to_the_person(world):
    favorites = world.bot.favorites
    assert await favorites.toggle(7, song("One")) == "added"
    assert await favorites.toggle(7, song("Two")) == "added"
    assert [entry["info"]["title"] for entry in await favorites.all(7)] == ["Two", "One"]
    assert await favorites.toggle(7, song("One")) == "removed"
    assert await favorites.count(7) == 1 and await favorites.count(8) == 0
    assert (await favorites.tracks(7))[0].title == "Two"
    await favorites.clear(7)
    assert await world.redis.exists("favorites:7") == 0


@pytest.mark.asyncio
async def test_there_is_a_limit(world):
    await world.redis.hset("favorites:7", mapping={str(number): "{}" for number in range(LIMIT)})
    assert await world.bot.favorites.toggle(7, song("One")) == "full"
    assert LIMIT == 500


@pytest.mark.asyncio
async def test_a_dead_message_channel_stops_nothing(world):
    world.text.fail = {"layout": http_error(), "embed": http_error(), "text": http_error()}
    await play(world, *"ABCDE")
    await world.session.over(world.player)
    await asyncio.sleep(0)
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_deleting_everything_includes_the_favourites(world):
    from src.commands.privacy_commands import PrivacyCommands
    from src.services.listening_stats_service import ListeningStats

    panel = SimpleNamespace(bot=world.bot, _redis=world.redis, _user_id=int)
    stats = ListeningStats(panel)
    panel.handle = lambda _guild, action, data: stats.personal[action](data)
    world.bot.panel = panel
    await world.bot.favorites.toggle(7, song("One"))
    await world.bot.favorites.toggle(8, song("Two"))
    for action, expected in (("show", "`/favorites clear`"), ("delete", "favorites are gone")):
        inter = SimpleNamespace(client=world.bot, guild=world.guild, user=SimpleNamespace(id=7), locale="en-US", guild_locale="en-US",
                                response=SimpleNamespace(defer=AsyncMock()), followup=SimpleNamespace(send=AsyncMock()))
        await PrivacyCommands(world.bot).answer(inter, action)
        embed = inter.followup.send.await_args.kwargs["view"].embed
        assert expected in f"{embed.description}{[field.value for field in embed.fields]}"
    assert await world.bot.favorites.count(7) == 0 and await world.bot.favorites.count(8) == 1


@pytest.mark.asyncio
async def test_kicked_out_of_the_voice_channel_the_player_goes(world):
    await play(world, "One")
    await world.session.gone(1)
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_events_of_discord_and_lavalink_reach_the_session(world, monkeypatch):
    from src.events import player_events

    monkeypatch.setattr(player_events, "QUEUE_END_SECONDS", 0)
    cog = player_events.PlayerEvents(world.bot)
    here, elsewhere = SimpleNamespace(channel=world.voice), SimpleNamespace(channel=None)
    guest = SimpleNamespace(id=7, bot=False, guild=world.guild)
    world.voice.voice_states = {BOT: object()}
    await cog.on_voice_state_update(guest, here, elsewhere)
    assert world.player.paused
    world.voice.voice_states[7] = object()
    await cog.on_voice_state_update(guest, elsewhere, here)
    assert not world.player.paused
    world.guild.query_members.assert_not_awaited()  # Discord has said that it is no bot
    await cog.on_track_start(SimpleNamespace(player=world.player, track=world.player.current))
    assert len(world.text.messages) == 1
    await cog.on_queue_end(SimpleNamespace(player=world.player))  # autoplay was faster
    assert len(world.text.messages) == 1
    await cog.on_voice_state_update(SimpleNamespace(id=BOT, bot=True, guild=world.guild), here, elsewhere)
    assert world.text.messages == {}


@pytest.mark.asyncio
async def test_a_vote_needs_the_share_the_server_has_chosen(tmp_path):
    from tests.test_who_may import Music

    server = Music(tmp_path, 1, 2, 3, 4, voteSkipPercent=25, skipMode="vote")
    server.cog = server.controls
    server.player.skip = AsyncMock()
    assert "1 more vote is needed." in (await server.vote(1))["view"].embed.description
    await server.vote(2)
    server.player.skip.assert_awaited_once()


@pytest.mark.asyncio
async def test_play_obeys_the_filters_and_turns(tmp_path):
    from tests.test_who_may import Music, song as wish

    server = Music(tmp_path, 1, found=[wish("Baby Shark"), wish("Other")], blockedSongs="baby shark", takeTurns=True,
                   queue=[wish("a1", requester=5), wish("a2", requester=5)])
    await server.play(1)
    assert server.titles == ["a1", "Other", "a2"]
    server = Music(tmp_path, 1, found=[wish("Baby Shark")], blockedSongs="baby shark")
    assert (await server.play(1))["text"] == "This song is on the block list of this server."
