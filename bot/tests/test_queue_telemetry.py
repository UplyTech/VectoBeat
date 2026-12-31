"""Events for the webhooks of a server."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.services.alert_service import AlertService
from src.services.queue_telemetry_service import QueueTelemetryService


def make(allowed, enabled=True):
    config = SimpleNamespace(enabled=True, endpoint="http://localhost/ingest", api_key=None, include_guild_metadata=True)
    settings = SimpleNamespace(
        webhook_preferences=AsyncMock(return_value=(enabled, set(allowed))),
        analytics_mode=AsyncMock(return_value="advanced"),
    )
    return QueueTelemetryService(config, settings)


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("allowed", "event", "sent"),
    [
        ([], "play", 1),
        (["track_start"], "play", 1),
        (["dj_override"], "skip", 1),
        (["queue_idle"], "queue_finished", 1),
        (["incident_created"], "incident_created", 1),
        (["queue_idle"], "play", 0),
    ],
)
async def test_events_chosen_in_the_panel_are_sent(allowed, event, sent):
    service = make(allowed)
    await service.emit(event=event, guild_id=42, shard_id=0, payload={"queue_length": 1})
    assert service._queue.qsize() == sent


@pytest.mark.asyncio
async def test_nothing_is_sent_while_webhooks_are_off():
    service = make([], enabled=False)
    await service.emit(event="play", guild_id=42, shard_id=0, payload={})
    assert service._queue.qsize() == 0


@pytest.mark.asyncio
@pytest.mark.parametrize(("enabled", "sent"), [(True, 1), (False, 0)])
async def test_incidents_reach_the_webhook_without_an_alert_address_of_ours(enabled, sent):
    telemetry = SimpleNamespace(emit=AsyncMock())
    settings = SimpleNamespace(get_settings=AsyncMock(return_value=SimpleNamespace(settings={"priorityCare": enabled})))
    alerts = AlertService(SimpleNamespace(priority_endpoint=None, incident_endpoint=None, api_key=None), settings, telemetry)
    await alerts.incident_alert(42, "Playback failed to load a track.", priority=True, track=None)
    assert telemetry.emit.await_count == sent
