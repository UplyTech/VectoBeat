"""
Tests for ServerSettingsService (src/services/server_settings_service.py).
Uses only pure/sync methods to avoid needing a real bot or event loop.
"""

from src.services.server_settings.defaults import DEFAULT_SERVER_SETTINGS
from src.services.server_settings_service import ServerSettingsService
from tests.server_settings_kit import svc


class TestClampByOrder:
    def test_returns_value_when_within_allowed(self):
        result = ServerSettingsService._clamp_by_order("smart", "full", ("off", "smart", "full"))
        assert result == "smart"

    def test_clamps_to_allowed_when_over(self):
        result = ServerSettingsService._clamp_by_order("full", "smart", ("off", "smart", "full"))
        assert result == "smart"

    def test_returns_allowed_for_unknown_value(self):
        result = ServerSettingsService._clamp_by_order("unknown", "off", ("off", "smart", "full"))
        assert result == "off"

    def test_off_is_minimum(self):
        result = ServerSettingsService._clamp_by_order("off", "full", ("off", "smart", "full"))
        assert result == "off"


class TestCoerceQueueLimit:
    def test_coerces_integer_string(self):
        assert ServerSettingsService._coerce_queue_limit("150") == 150

    def test_coerces_float(self):
        assert ServerSettingsService._coerce_queue_limit(99.9) == 99

    def test_returns_default_for_none(self):
        result = ServerSettingsService._coerce_queue_limit(None)
        assert result == DEFAULT_SERVER_SETTINGS["queueLimit"]

    def test_minimum_of_one(self):
        assert ServerSettingsService._coerce_queue_limit(0) == 1
        assert ServerSettingsService._coerce_queue_limit(-50) == 1


class TestDefaultState:
    def test_returns_free_tier(self, svc):
        state = svc._default_state()
        assert state.tier == "free"

    def test_returns_copy_of_defaults(self, svc):
        state = svc._default_state()
        state.settings["queueLimit"] = 9999
        assert svc._default_state().settings["queueLimit"] == DEFAULT_SERVER_SETTINGS["queueLimit"]

    def test_signature_is_none(self, svc):
        assert svc._default_state().signature is None
