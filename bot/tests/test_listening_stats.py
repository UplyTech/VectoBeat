"""Statistics: sums for everyone, names only with consent, and a look back every month."""

import json
from datetime import datetime, timedelta
from types import SimpleNamespace

import pytest
from tests.panel_world import KAYA, MILA, utc, world

from src.services.guild_options_service import zone_of
from src.services.listening_stats.months import evening_of, months_back
from tests.listening_stats_kit import NOW, listen, played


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
    monkeypatch.setattr("time.monotonic", lambda: clock.now)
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
