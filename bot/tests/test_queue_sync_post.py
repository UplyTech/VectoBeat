"""Sending the queue to the website."""

from unittest.mock import MagicMock, AsyncMock

import pytest

from src.services.queue_sync_service import QueueSyncService, SNAPSHOT_TIERS
from tests.queue_sync_kit import cfg_enabled, mock_settings


class TestPost:
    @pytest.mark.asyncio
    async def test_sends_authorization_header(self, cfg_enabled, mock_settings):
        svc = QueueSyncService(cfg_enabled, mock_settings)

        captured_headers = {}

        def fake_post(url, json=None, headers=None):
            if headers:
                captured_headers.update(headers)
            cm = MagicMock()
            cm.__aenter__ = AsyncMock(return_value=MagicMock(status=200))
            cm.__aexit__ = AsyncMock(return_value=False)
            return cm

        svc._session = MagicMock()
        svc._session.post = fake_post
        payload = {"guildId": "123", "queue": [], "reason": "test", "metadata": {}}  # type: ignore[typeddict-item]
        await svc._post(payload) # type: ignore[arg-type]
        assert "Authorization" in captured_headers
        assert "Bearer key" in captured_headers["Authorization"]

    @pytest.mark.asyncio
    async def test_logs_warning_on_4xx(self, cfg_enabled, mock_settings, caplog):
        svc = QueueSyncService(cfg_enabled, mock_settings)

        resp_mock = MagicMock()
        resp_mock.status = 401
        resp_mock.text = AsyncMock(return_value="unauthorized")

        cm = MagicMock()
        cm.__aenter__ = AsyncMock(return_value=resp_mock)
        cm.__aexit__ = AsyncMock(return_value=False)

        svc._session = MagicMock()
        svc._session.post = MagicMock(return_value=cm)

        import logging
        with caplog.at_level(logging.WARNING, logger="VectoBeat.QueueSync"):
            payload = {"guildId": "123", "queue": [], "reason": "test", "metadata": {}}  # type: ignore[typeddict-item]
            await svc._post(payload) # type: ignore[arg-type]

        assert any("failed" in r.message.lower() for r in caplog.records)


class TestSnapshotTiers:
    def test_free_not_included(self):
        assert "free" not in SNAPSHOT_TIERS

    def test_pro_included(self):
        assert "pro" in SNAPSHOT_TIERS

    def test_enterprise_included(self):
        assert "enterprise" in SNAPSHOT_TIERS
