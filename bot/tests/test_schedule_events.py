"""Reminders, server events and the quiet night."""

from types import SimpleNamespace

import discord
import pytest
from tests.panel_world import KAYA, utc

from src.services.panel_errors import PanelError
from src.services.schedule.times import is_night
from tests.schedule_service_kit import planned


# ------------------------------------------------------------------ reminder
@pytest.mark.asyncio
async def test_the_reminder_comes_once_before_the_start():
    service, bot, player, _entry = await planned(remind={"minutes": 15, "channelId": "31"})
    channel = bot.guilds[0].text_channels[0]
    assert await service.run_due(utc(2026, 7, 3, 17, 45, 5)) == 0
    await service.run_due(utc(2026, 7, 3, 17, 45, 40))
    channel.send.assert_awaited_once()
    message = channel.send.await_args.kwargs
    moment = int(utc(2026, 7, 3, 18).timestamp())
    assert message["view"].text == f"**friday** starts <t:{moment}:R> in <#11>, at <t:{moment}:t>."
    assert message["allowed_mentions"].everyone is False
    assert player.queue == []


@pytest.mark.asyncio
@pytest.mark.parametrize("channel, code", [("32", "may_not_write"), ("77", "text_channel_missing")])
async def test_a_reminder_needs_a_channel_the_bot_may_write_in(channel, code):
    with pytest.raises(PanelError, match=code):
        await planned(remind={"minutes": 15, "channelId": channel})


# ------------------------------------------------------------------ events
def event(start, status=discord.EventStatus.scheduled, kind=discord.EntityType.voice):
    return SimpleNamespace(id=5, name="Game night", status=status, entity_type=kind, channel_id=11, start_time=start, end_time=None)


@pytest.mark.asyncio
async def test_the_bot_comes_along_to_server_events():
    service, bot, player, _entry = await planned()
    guild = bot.guilds[0]
    guild.scheduled_events = [event(utc(2026, 7, 1, 17))]
    assert await service.run_due(utc(2026, 7, 1, 17)) == 0  # off by default
    await service.handle(1, "schedule-options", {"events": {"on": True, "playlist": "friday"}})
    assert await service.run_due(utc(2026, 7, 1, 16, 59)) == 0
    assert await service.run_due(utc(2026, 7, 1, 17)) == 1
    assert await service.run_due(utc(2026, 7, 1, 17, 1)) == 0
    assert [entry.title for entry in player.queue] == ["Saved"]
    assert (await service.handle(1, "schedule-board", {}))["events"]["upcoming"][0]["name"] == "Game night"


@pytest.mark.asyncio
async def test_an_event_that_starts_early_counts_and_a_place_outside_does_not():
    service, bot, _player, _entry = await planned()
    await service.handle(1, "schedule-options", {"events": {"on": True, "playlist": None}})
    bot.guilds[0].scheduled_events = [event(utc(2026, 7, 1, 17), kind=discord.EntityType.external)]
    assert await service.run_due(utc(2026, 7, 1, 17)) == 0
    bot.guilds[0].scheduled_events = [event(utc(2026, 7, 1, 17), status=discord.EventStatus.active)]
    assert await service.run_due(utc(2026, 7, 1, 16, 40)) == 1


# ------------------------------------------------------------------ night
@pytest.mark.parametrize("clock, expected", [("21:59", False), ("22:00", True), ("03:00", True), ("07:00", False)])
def test_a_night_goes_past_midnight(clock, expected):
    assert is_night(clock, "22:00", "07:00") is expected


@pytest.mark.asyncio
async def test_the_night_is_quieter_and_the_morning_as_before():
    service, _bot, player, _entry = await planned()
    await service.handle(1, "schedule-options", {"night": {"on": True, "from": "22:00", "to": "07:00", "volume": 25}})
    await service.run_due(utc(2026, 7, 1, 19, 59))
    assert player.volume == 80
    await service.run_due(utc(2026, 7, 1, 20))  # 22:00 in Berlin
    assert player.volume == 25
    await service.run_due(utc(2026, 7, 2, 5))
    assert player.volume == 80


@pytest.mark.asyncio
async def test_who_turns_it_up_at_night_is_left_alone():
    service, _bot, player, _entry = await planned()
    await service.handle(1, "schedule-options", {"night": {"on": True, "from": "22:00", "to": "07:00", "volume": 25}})
    await service.run_due(utc(2026, 7, 1, 20))
    player.volume = 60
    await service.run_due(utc(2026, 7, 1, 21))
    assert player.volume == 60
    await service.run_due(utc(2026, 7, 2, 5))
    assert player.volume == 60


@pytest.mark.asyncio
async def test_renaming_a_playlist_keeps_the_schedule_working():
    service, _bot, _player, _entry = await planned()
    await service.handle(1, "schedule-options", {"events": {"on": True, "playlist": "friday"}})
    await service.handle(1, "playlist-edit", {"name": "friday", "op": "rename", "title": "Party", "actorId": KAYA})
    board = await service.handle(1, "schedule-board", {})
    assert (board["entries"][0]["playlist"], board["entries"][0]["problem"], board["events"]["playlist"]) == ("party", None, "party")
