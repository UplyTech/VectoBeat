"""Plans and history of the Control Panel."""

import json
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest

from src.services.panel_service import PanelError
from tests.panel_service_kit import make, track


@pytest.mark.asyncio
async def test_schedule_runs_once_in_its_minute_and_own_time_zone():
    service, bot, player = make()
    saved = await service.handle(
        1, "schedule-save", {"playlist": "friday", "days": [4], "time": "20:00", "timezone": "Europe/Berlin", "channelId": "11"}
    )
    friday_evening = datetime(2026, 7, 3, 18, 0, 30, tzinfo=timezone.utc)  # 20:00 in Berlin
    assert await service.run_due(friday_evening) == 1
    assert await service.run_due(friday_evening.replace(second=50)) == 0
    assert await service.run_due(friday_evening.replace(hour=20)) == 0
    assert [entry.title for entry in player.queue] == ["Saved"]
    await service.handle(1, "schedule-delete", {"id": saved["id"]})
    assert await service.handle(1, "schedule", {}) == []


@pytest.mark.asyncio
@pytest.mark.parametrize("change", [{"time": "25:00"}, {"days": []}, {"channelId": "99"}, {"timezone": "Mars/Base"}])
async def test_incomplete_schedule_is_refused(change):
    service, _bot, _player = make()
    data = {"playlist": "friday", "days": [4], "time": "20:00", "timezone": "Europe/Berlin", "channelId": "11", **change}
    with pytest.raises(PanelError):
        await service.handle(1, "schedule-save", data)


@pytest.mark.asyncio
async def test_history_keeps_the_latest_songs():
    service, bot, _player = make()
    for title in ("First", "Second"):
        await service.on_track_start(SimpleNamespace(track=track(title), player=SimpleNamespace(guild_id=1)))
    history = await service.handle(1, "history", {})
    assert [entry["title"] for entry in history] == ["Second", "First"]
    assert json.loads(bot.playlist_service._redis.lists["panel:history:1"][0])["playedAt"]
