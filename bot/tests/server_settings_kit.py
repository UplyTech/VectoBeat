"""Values that several files of this folder share."""

from unittest.mock import patch

import pytest

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.server_settings_service import ServerSettingsService


@pytest.fixture
def svc():
    cfg = ControlPanelAPIConfig(
        enabled=True,
        base_url="https://vectobeat.test",
        api_key="test-key",
    )
    with patch("src.services.server_settings.limits.get_plan_capabilities") as mock_plan:
        mock_plan.return_value = {
            "limits": {"queue": 200},
            "serverSettings": {
                "maxSourceAccessLevel": "unlimited",
                "maxPlaybackQuality": "hires",
                "maxAnalyticsMode": "predictive",
                "maxAutomationLevel": "full",
                "allowAutomationWindow": True,
                "allowedLavalinkRegions": ["auto", "eu", "us"],
                "multiSourceStreaming": True,
                "playlistSync": True,
                "aiRecommendations": True,
                "exportWebhooks": True,
            },
        }
        service = ServerSettingsService(cfg, default_prefix="!")
        yield service
