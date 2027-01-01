"""The schedule: time zones, daylight saving, reminders, server events and quiet nights."""

from datetime import date, timedelta
from zoneinfo import ZoneInfo

import pytest
from tests.panel_world import text_channel, utc

from src.services.schedule.times import start_of
from tests.schedule_service_kit import FRIDAY, planned

BERLIN = ZoneInfo("Europe/Berlin")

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
