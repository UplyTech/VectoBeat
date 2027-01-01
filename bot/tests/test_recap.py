"""The month in music, and how long statistics are kept."""

import json
from datetime import timedelta

import pytest
from tests.panel_world import KAYA, utc, world

from src.services import listening_stats_service as stats_module
from tests.listening_stats_kit import NOW, listen, played


# ------------------------------------------------------------------ recap
@pytest.mark.asyncio
async def test_recap_of_a_month_and_the_message_on_the_first():
    service, bot, _player = world()
    for day in (6, 6, 13, 13, 13, 20):
        await listen(service, KAYA, at=utc(2026, 11, day, 20), title="Low Tide" if day != 20 else "Late Moon")
    recap = await service.recap.build(1, "2026-11")
    assert (recap["songs"], recap["evenings"], recap["first"]["title"]) == (6, 3, "Low Tide")
    assert (recap["top"][0]["plays"], recap["loudest"], recap["longest"]) == (5, {"weekday": 4, "hour": 21, "songs": 6}, {"day": "2026-11-13", "songs": 3})

    channel = bot.guilds[0].text_channels[0]
    noon = utc(2026, 12, 1, 11)
    await service.run_due(noon)
    channel.send.assert_not_awaited()  # off by default
    await service.handle(1, "recap-options", {"on": True, "channelId": "31"})
    await service.run_due(noon - timedelta(hours=2))
    channel.send.assert_not_awaited()
    await service.run_due(noon)
    await service.run_due(noon + timedelta(minutes=1))
    channel.send.assert_awaited_once()
    embed = channel.send.await_args.kwargs["view"].embed
    assert embed.title == "Your 2026 in music"  # December brings the whole year
    assert "6 songs on 3 evenings" in embed.description and "Kaya" not in embed.description


@pytest.mark.asyncio
async def test_a_finished_month_keeps_only_its_most_played_titles(monkeypatch):
    monkeypatch.setattr(stats_module, "KEPT_TITLES", 1)
    service, _bot, _player = world()
    await service._redis.set("panel:stats:1:since", utc(2026, 5, 1).isoformat())
    for title in ("A", "B", "B"):
        await listen(service, None, at=utc(2026, 5, 4, 20), title=title)
    for bucket in [key for key in service._redis.hashes if ":d:" in key]:
        del service._redis.hashes[bucket]  # days end by themselves
    await service.stats.close_month(1, "2026-05")
    recap = await service.recap.build(1, "2026-05")
    assert ([song["title"] for song in recap["top"]], recap["songs"]) == (["B"], 3)
    assert len(service._redis.hashes["panel:stats:1:songs"]) == 1


@pytest.mark.asyncio
async def test_a_server_that_leaves_is_deleted_after_30_days():
    service, _bot, _player = world()
    await listen(service, KAYA)
    await service.stats.server_left(1)
    keys = [key for key in (*service._redis.keys, *service._redis.hashes) if key.startswith("panel:stats:1:")]
    assert keys and all(service._redis.ttl[key] == 30 * 86400 for key in keys)
    await service.stats.server_joined(1)
    assert "panel:stats:1:since" not in service._redis.ttl


# ------------------------------------------------------------------ names in the history
@pytest.mark.asyncio
async def test_after_a_day_only_who_has_agreed_is_still_named():
    service, _bot, _player = world()
    for title, person, hours in (("old", KAYA, 25), ("agreed", 43, 25), ("new", KAYA, 1)):
        await service._redis.lpush("panel:history:1", json.dumps({**played(requester=person), "title": title, "playedAt": (NOW - timedelta(hours=hours)).isoformat()}))
    await service.handle(1, "me-stats-set", {"actorId": "43", "on": True})
    await service.run_due(NOW)
    assert [(entry["title"], bool(entry["requester"])) for entry in await service.stored_history(1)] == [("new", True), ("agreed", True), ("old", False)]
    # Who throws the bot out gets nothing kept about people who have not agreed.
    await service.stats.server_left(1)
    assert [entry["title"] for entry in await service.stored_history(1) if entry["requester"]] == ["agreed"]
