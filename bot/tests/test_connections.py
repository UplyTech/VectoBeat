"""What the website hears about songs: only for people and servers that have connected something."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.connections_service import Connections
from src.services.connections import sending
from src.services.connections.sending import enough
from tests.session_world import World
from tests.trouble_kit import track


def connected(tmp_path, **wishes):
    world = World(tmp_path, people=(7, 8, 9))
    service = Connections(world.bot, ControlPanelAPIConfig(enabled=True, base_url="http://website"))
    for name, value in wishes.items():
        setattr(service, name, frozenset(value))
    world.player.current, world.player.queue = track(ms=40_000), [track("Next")]
    return world, service


@pytest.mark.parametrize("ms, seconds", [(29_000, None), (60_000, 30), (3_600_000, 240)])
def test_half_a_song_or_four_minutes(ms, seconds):
    assert enough(ms) == seconds


@pytest.mark.asyncio
async def test_nobody_is_named_without_a_connection(tmp_path):
    world, service = connected(tmp_path)
    service.started(world.player, world.player.current)
    assert not service._outbox and not service._listening


@pytest.mark.asyncio
async def test_only_who_wants_it_and_was_there_long_enough(tmp_path, monkeypatch):
    world, service = connected(tmp_path, listeners=(7, 8, 55))
    monkeypatch.setattr(sending, "enough", lambda _ms: 0.04)
    service.started(world.player, world.player.current)
    await asyncio.sleep(0.015)
    del world.voice.voice_states[8]
    await asyncio.sleep(0.06)
    assert [(event["kind"], event["listeners"], event["requester"]) for event in service._outbox] == [("heard", ["7"], "7")]
    await asyncio.sleep(0.05)
    assert len(service._outbox) == 1
    await service.close()


@pytest.mark.asyncio
async def test_a_pause_does_not_count_and_the_next_song_ends_it(tmp_path, monkeypatch):
    world, service = connected(tmp_path, listeners=(7,))
    monkeypatch.setattr(sending, "enough", lambda _ms: 0.04)
    world.player.paused = True
    service.started(world.player, world.player.current)
    await asyncio.sleep(0.06)
    assert not service._outbox
    world.player.paused, world.player.current = False, track("Other")
    await asyncio.sleep(0.03)
    assert not service._outbox and service._listening[1].done()


@pytest.mark.asyncio
async def test_the_own_song_is_next_once(tmp_path):
    world, service = connected(tmp_path, next=(7,))
    service.started(world.player, world.player.current)
    service.started(world.player, world.player.current)
    assert service._outbox == [{"kind": "next", "userId": "7", "guildId": "1", "server": "Friday Lounge", "title": "Next"}]


@pytest.mark.asyncio
async def test_twitch_hears_a_song_once_and_never_in_a_quiz(tmp_path):
    world, service = connected(tmp_path, twitch=(1,))
    service.started(world.player, world.player.current)
    world.player.current.extra["continues"] = True
    service.started(world.player, world.player.current)
    assert [event["kind"] for event in service._outbox] == ["playing"]
    world.player.store("quiz", object())
    service.started(world.player, track("Secret"))
    assert len(service._outbox) == 1


@pytest.mark.asyncio
async def test_an_evening_only_for_servers_somebody_waits_for(tmp_path):
    world, service = connected(tmp_path, evenings=(1,))
    service.evening(world.guild, "10", "friday")
    service.evening(SimpleNamespace(id=2), "10", "friday")
    assert service._outbox == [{"kind": "evening", "guildId": "1", "server": "Friday Lounge", "channel": "Living room", "playlist": "friday"}]


@pytest.mark.asyncio
async def test_a_website_that_is_away_gets_it_later_and_the_wishes_stay(tmp_path):
    _world, service = connected(tmp_path, next=(7,))
    service._send("playing", guildId="1")
    service._request = AsyncMock(return_value=None)
    await service.flush()
    await service.refresh()
    assert len(service._outbox) == 1 and service.next == {7}
    service._request = AsyncMock(return_value={"listeners": ["8", "x"], "next": []})
    await service.flush()
    await service.refresh()
    assert not service._outbox and service.listeners == {8} and not service.next
