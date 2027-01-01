"""Values that several files of this folder share."""

from unittest.mock import MagicMock, AsyncMock

import pytest

from src.configs.sections.services import QueueSyncConfig


@pytest.fixture
def cfg_enabled():
    return QueueSyncConfig(enabled=True, endpoint="https://example.com/api/queue-sync", api_key="key")


@pytest.fixture
def mock_settings():
    svc = MagicMock()
    svc.tier = AsyncMock(return_value="pro")
    return svc
