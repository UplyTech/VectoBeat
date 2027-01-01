"""Empty voice channel, status of the voice channel, end of an evening, favourites."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest
from tests.session_world import BOT

from src.services.panel_errors import PanelError
from src.views.evening_view import SaveEvening
from tests.session_kit import play, world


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
