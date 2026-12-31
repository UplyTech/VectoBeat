"""The schedule: time zones, daylight saving, reminders, server events and quiet nights."""

from datetime import date, timedelta
from types import SimpleNamespace
from zoneinfo import ZoneInfo

import discord
import pytest

from src.services.panel_errors import PanelError
from src.services.schedule_service import is_night, start_of
from tests.panel_world import KAYA, song, text_channel, utc, world

BERLIN = ZoneInfo("Europe/Berlin")
FRIDAY = {"playlist": "friday", "days": [4], "time": "20:00", "timezone": "Europe/Berlin", "channelId": "11"}


async def planned(**changes):
    service, bot, player = world()
    await bot.playlist_service.save_playlist(1, "friday", [song("Saved")])
    entry = await service.handle(1, "schedule-save", {**FRIDAY, **changes})
    return service, bot, player, entry


# ------------------------------------------------------------------ time
@pytest.mark.parametrize("day, clock, expected", [
    (date(2026, 7, 3), "20:00", utc(2026, 7, 3, 18)),  # summer
    (date(2026, 12, 25), "20:00", utc(2026, 12, 25, 19)),  # winter
    (date(2026, 3, 29), "02:30", utc(2026, 3, 29, 1, 30)),  # skipped by the clock: 03:30
    (date(2026, 10, 25), "02:30", utc(2026, 10, 25, 0, 30)),  # comes twice: the first one
])
def test_start_follows_daylight_saving(day, clock, expected):
    assert start_of(day, clock, BERLIN) == expected


@pytest.mark.asyncio
@pytest.mark.parametrize("before, after", [
    (utc(2026, 3, 27, 19), utc(2026, 4, 3, 18)),  # the clock went forward in between
    (utc(2026, 10, 23, 18), utc(2026, 10, 30, 19)),  # and back
])
async def test_friday_at_eight_stays_at_eight_when_the_clock_changes(before, after):
    service, _bot, _player, _entry = await planned()
    for start in (before, after):
        assert await service.run_due(start - timedelta(minutes=1)) == 0
        assert await service.run_due(start + timedelta(seconds=10)) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("day, moments, expected", [
    (utc(2026, 10, 25), [(0, 30), (1, 30)], 1),  # half past two comes twice, the music starts once
    (utc(2026, 3, 29), [(0, 30), (1, 30)], 1),  # half past two does not come at all, the music starts anyway
])
async def test_a_start_in_the_hour_of_the_change_happens_once(day, moments, expected):
    service, _bot, _player, _entry = await planned(days=[6], time="02:30")
    assert sum([await service.run_due(day.replace(hour=hour, minute=minute)) for hour, minute in moments]) == expected


@pytest.mark.asyncio
async def test_the_time_zone_belongs_to_the_server():
    service, _bot, _player, _entry = await planned()
    # The browser of somebody else is somewhere else. The server stays in its zone.
    entry = await service.handle(1, "schedule-save", {**FRIDAY, "timezone": "America/New_York"})
    assert entry["timezone"] == "Europe/Berlin"
    await service.handle(1, "schedule-options", {"timezone": "America/New_York"})
    assert await service.run_due(utc(2026, 7, 3, 18)) == 0
    assert await service.run_due(utc(2026, 7, 4, 0)) == 2  # still Friday, eight in the evening, in New York
    assert (await service.handle(1, "schedule-board", {}))["timezone"] == "America/New_York"


@pytest.mark.asyncio
async def test_a_short_break_of_the_bot_does_not_cancel_the_evening():
    service, _bot, _player, _entry = await planned()
    assert await service.run_due(utc(2026, 7, 3, 18, 1, 30)) == 1
    assert await service.run_due(utc(2026, 7, 10, 18, 5)) == 0


# ------------------------------------------------------------------ entries
@pytest.mark.asyncio
async def test_a_deleted_entry_comes_back_with_its_id():
    service, _bot, _player, entry = await planned()
    await service.handle(1, "schedule-delete", {"id": entry["id"]})
    assert await service.handle(1, "schedule", {}) == []
    assert await service.handle(1, "schedule-save", entry) == entry
    assert await service.handle(1, "schedule", {}) == [entry]


@pytest.mark.asyncio
async def test_the_board_says_what_is_wrong():
    service, bot, _player, _entry = await planned(remind={"minutes": 15, "channelId": "31"})
    bot.guilds[0].text_channels = [text_channel(31, may_write=False)]
    board = await service.handle(1, "schedule-board", {})
    assert (board["entries"][0]["problem"], board["entries"][0]["duration"]) == ("reminder_gone", 180_000)
    await service.handle(1, "playlist-delete", {"name": "friday"})
    assert (await service.handle(1, "schedule-board", {}))["entries"][0]["problem"] == "playlist_gone"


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
