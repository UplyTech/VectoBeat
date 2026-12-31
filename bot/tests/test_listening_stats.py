"""Statistics: sums for everyone, names only with consent, and a look back every month."""

import json
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest

from src.services import listening_stats_service as stats_module
from src.services.listening_stats_service import evening_of, months_back
from src.services.guild_options_service import zone_of
from tests.panel_world import KAYA, MILA, utc, world

NOW = datetime.now(timezone.utc)


def played(title="Low Tide", requester=None, author="Ana"):
    return {"title": title, "author": author, "duration": 200_000, "uri": "https://x", "artworkUrl": None, "requester": requester}


async def listen(service, *people, at=NOW, title="Low Tide"):
    for person in people:
        await service.stats.started(1, played(title, person), at)


def test_the_night_belongs_to_the_evening_before():
    # Saturday, half past one in Berlin.
    day, weekday, hour = evening_of(utc(2026, 7, 3, 23, 30), zone_of("Europe/Berlin"))
    assert (day.isoformat(), weekday, hour) == ("2026-07-03", 4, 1)
    assert months_back(day, 3) == ["2026-05", "2026-06", "2026-07"]
    assert months_back(datetime(2027, 1, 5), 2) == ["2026-12", "2027-01"]


# ------------------------------------------------------------------ consent
@pytest.mark.asyncio
async def test_without_consent_a_person_is_only_part_of_the_sum():
    service, _bot, _player = world()
    await listen(service, KAYA, KAYA, MILA, None)
    summary = await service.handle(1, "stats", {"period": "week", "actorId": KAYA})
    assert (summary["songs"], summary["people"], summary["someone"], summary["autoplay"], summary["me"]) == (4, [], 3, 1, {"on": False})
    kept = json.dumps([service._redis.hashes, service._redis.keys, [list(values) for values in service._redis.sets.values()]])
    assert f'"{KAYA}"' not in kept and f'"{MILA}"' not in kept


@pytest.mark.asyncio
async def test_names_appear_with_consent_and_disappear_at_once():
    service, _bot, _player = world()
    await listen(service, KAYA)
    await service.handle(1, "me-stats-set", {"on": True, "actorId": KAYA})
    await listen(service, KAYA, KAYA, MILA)
    summary = await service.handle(1, "stats", {"period": "month", "actorId": KAYA})
    assert ([(person["name"], person["songs"]) for person in summary["people"]], summary["someone"]) == ([("Kaya", 2)], 2)
    own = await service.handle(1, "me-stats", {"actorId": KAYA})
    assert (own["on"], own["songs"], own["servers"]) == (True, 2, [{"name": "Friday Lounge", "songs": 2}])

    assert (await service.handle(1, "me-stats-set", {"on": False, "actorId": KAYA}))["songs"] == 0
    summary = await service.handle(1, "stats", {"period": "month"})
    assert (summary["people"], summary["someone"], summary["songs"]) == ([], 4, 4)
    assert f"'{KAYA}'" not in str(service._redis.hashes) and not service._redis.sets.get(f"panel:stats-person:{KAYA}")


@pytest.mark.asyncio
async def test_deleting_also_takes_the_id_out_of_the_history():
    service, _bot, _player = world()
    for title, person in (("A", 42), ("B", 43)):
        track = SimpleNamespace(title=title, author="X", duration=1000, uri=None, artwork_url=None, source_name="youtube", requester=person, track="enc", identifier="i")
        await service.on_track_start(SimpleNamespace(track=track, player=SimpleNamespace(guild_id=1)))
    await service.handle(1, "me-stats-delete", {"actorId": KAYA})
    history = await service.handle(1, "history", {})
    assert [(entry["title"], entry["requesterName"]) for entry in history] == [("B", "Mila"), ("A", None)]
    assert all("encoded" not in entry for entry in history)


@pytest.mark.asyncio
async def test_own_statistics_work_without_a_server():
    service, _bot, _player = world()
    assert (await service.handle(0, "me-stats", {"actorId": KAYA}))["on"] is False


# ------------------------------------------------------------------ sums
@pytest.mark.asyncio
async def test_the_history_from_before_counts_once_and_without_people():
    service, _bot, _player = world()
    for days in (3, 2, 1):
        await service._redis.lpush("panel:history:1", json.dumps({**played(requester=KAYA), "playedAt": (NOW - timedelta(days=days)).isoformat()}))
    first = await service.handle(1, "stats", {"period": "all"})
    again = await service.handle(1, "stats", {"period": "all"})
    assert first["songs"] == again["songs"] == 3
    assert (first["ms"], first["people"], first["since"]) == (600_000, [], (NOW - timedelta(days=3)).isoformat())


@pytest.mark.asyncio
async def test_time_counts_as_long_as_a_song_really_ran(monkeypatch):
    service, _bot, _player = world()
    clock = SimpleNamespace(now=0.0)
    monkeypatch.setattr(stats_module.time, "monotonic", lambda: clock.now)
    await listen(service, None)
    clock.now = 30
    await service.stats.ended(1)  # skipped after half a minute
    await listen(service, None)
    clock.now = 10_000
    await listen(service, None)  # the end got lost, the song counts with its length
    assert (await service.handle(1, "stats", {"period": "week"}))["ms"] == 230_000


@pytest.mark.asyncio
async def test_a_period_is_compared_only_when_the_one_before_is_complete():
    service, _bot, _player = world()
    await listen(service, None, at=NOW - timedelta(days=8))
    await listen(service, None, None)
    assert (await service.handle(1, "stats", {"period": "week"}))["previous"] is None
    service._redis.keys["panel:stats:1:since"] = (NOW - timedelta(days=100)).isoformat()
    week = await service.handle(1, "stats", {"period": "week"})
    assert (week["songs"], week["previous"]["songs"], len(week["series"]), week["series"][-1]["songs"]) == (2, 1, 7, 2)
    assert (len((await service.handle(1, "stats", {"period": "year"}))["series"])) == 12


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
