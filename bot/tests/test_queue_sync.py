"""
Tests for QueueSyncService (src/services/queue_sync_service.py).
Uses mocks to avoid real aiohttp/lavalink connections.
"""

from unittest.mock import MagicMock, AsyncMock

import pytest

from src.configs.sections.services import QueueSyncConfig
from src.services.queue_sync_service import QueueSyncService
from tests.queue_sync_kit import cfg_enabled, mock_settings


@pytest.fixture
def cfg_disabled():
    return QueueSyncConfig(enabled=False, endpoint=None, api_key=None)


@pytest.fixture
def mock_player():
    player = MagicMock()
    player.fetch.return_value = None
    track = MagicMock()
    track.title = "Test Song"
    track.author = "Test Artist"
    track.duration = 180_000
    track.uri = "https://youtube.com/watch?v=test"
    track.artwork_url = None
    track.source_name = "youtube"
    track.requester = 123456789
    player.current = track
    player.queue = [track]
    player.paused = False
    player.volume = 100
    return player


class TestSnapshot:
    def test_snapshot_includes_now_playing(self, mock_player):
        snap = QueueSyncService._snapshot(mock_player)
        assert snap["nowPlaying"] is not None
        assert snap["nowPlaying"]["title"] == "Test Song"

    def test_snapshot_includes_queue(self, mock_player):
        snap = QueueSyncService._snapshot(mock_player)
        assert len(snap["queue"]) == 1
        assert snap["queue"][0]["author"] == "Test Artist"

    def test_snapshot_paused_state(self, mock_player):
        mock_player.paused = True
        snap = QueueSyncService._snapshot(mock_player)
        assert snap["paused"] is True

    def test_snapshot_volume(self, mock_player):
        snap = QueueSyncService._snapshot(mock_player)
        assert snap["volume"] == 100

    def test_snapshot_no_current_track(self):
        player = MagicMock()
        player.fetch.return_value = None
        player.current = None
        player.queue = []
        player.paused = False
        player.volume = 50
        snap = QueueSyncService._snapshot(player)
        assert snap["nowPlaying"] is None
        assert snap["queue"] == []

    def test_snapshot_requester_stringified(self, mock_player):
        snap = QueueSyncService._snapshot(mock_player)
        assert snap["nowPlaying"] is not None
        assert isinstance(snap["nowPlaying"]["requester"], str)


class TestPublishState:
    @pytest.mark.asyncio
    async def test_disabled_service_does_not_queue(self, cfg_disabled, mock_settings, mock_player):
        svc = QueueSyncService(cfg_disabled, mock_settings)
        await svc.publish_state(123, mock_player, "track_started")
        assert svc._queue.qsize() == 0

    @pytest.mark.asyncio
    async def test_free_tier_does_not_queue(self, cfg_enabled, mock_settings, mock_player):
        mock_settings.tier = AsyncMock(return_value="free")
        svc = QueueSyncService(cfg_enabled, mock_settings)
        svc._session = MagicMock()  # pretend started
        await svc.publish_state(123, mock_player, "track_started")
        assert svc._queue.qsize() == 0

    @pytest.mark.asyncio
    async def test_pro_tier_queues_payload(self, cfg_enabled, mock_settings, mock_player):
        mock_settings.tier = AsyncMock(return_value="pro")
        svc = QueueSyncService(cfg_enabled, mock_settings)
        svc._session = MagicMock()  # pretend started
        await svc.publish_state(123, mock_player, "track_started")
        assert svc._queue.qsize() == 1

    @pytest.mark.asyncio
    async def test_backlog_limit_drops_payload(self, cfg_enabled, mock_settings, mock_player):
        mock_settings.tier = AsyncMock(return_value="pro")
        svc = QueueSyncService(cfg_enabled, mock_settings)
        svc._session = MagicMock()
        # Fill queue beyond MAX_QUEUE_DEPTH
        for _ in range(QueueSyncService.MAX_QUEUE_DEPTH):
            svc._queue.put_nowait({"guildId": "fill", "queue": []}) # type: ignore[typeddict-item]
        init_size = svc._queue.qsize()
        await svc.publish_state(123, mock_player, "overflow")
        # Queue should not have grown
        assert svc._queue.qsize() == init_size

    @pytest.mark.asyncio
    async def test_payload_contains_guild_id(self, cfg_enabled, mock_settings, mock_player):
        mock_settings.tier = AsyncMock(return_value="pro")
        svc = QueueSyncService(cfg_enabled, mock_settings)
        svc._session = MagicMock()
        await svc.publish_state(999, mock_player, "test")
        payload = svc._queue.get_nowait()
        assert payload["guildId"] == "999"
