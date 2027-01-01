"""What the bot knows about a server without asking."""

from src.services.server_settings.defaults import DEFAULT_SERVER_SETTINGS
from src.services.server_settings.states import GuildSettingsState
from tests.server_settings_kit import svc


class TestInvalidate:
    def test_removes_cache_entry(self, svc):
        state = GuildSettingsState(tier="pro", settings={}, signature="sig")
        import time
        svc._cache[12345] = (state, time.monotonic() + 300)
        svc.invalidate(12345)
        assert 12345 not in svc._cache

    def test_handles_missing_guild_gracefully(self, svc):
        # Should not raise
        svc.invalidate(99999)

    def test_handles_string_guild_id(self, svc):
        import time
        state = GuildSettingsState(tier="pro", settings={}, signature=None)
        svc._cache[456] = (state, time.monotonic() + 300)
        svc.invalidate("456")
        assert 456 not in svc._cache


class TestBrandingSnapshot:
    def test_returns_defaults_when_no_cache(self, svc):
        snap = svc.branding_snapshot(None)
        assert "accent" in snap
        assert "prefix" in snap

    def test_reads_cached_accent(self, svc):
        import time
        state = GuildSettingsState(
            tier="pro",
            settings={**DEFAULT_SERVER_SETTINGS, "brandingAccentColor": "#ABCDEF"},
            signature=None,
        )
        svc._cache[777] = (state, time.monotonic() + 300)
        snap = svc.branding_snapshot(777)
        assert snap["accent"] == "#ABCDEF"

    def test_reads_cached_prefix(self, svc):
        import time
        state = GuildSettingsState(
            tier="pro",
            settings={**DEFAULT_SERVER_SETTINGS, "customPrefix": ">"},
            signature=None,
        )
        svc._cache[778] = (state, time.monotonic() + 300)
        snap = svc.branding_snapshot(778)
        assert snap["prefix"] == ">"


class TestStateFromPayload:
    def test_merges_with_defaults(self, svc):
        payload = {"tier": "pro", "settings": {"queueLimit": 250}, "signature": "abc"}
        state = svc._state_from_payload(payload)
        assert state.tier == "pro"
        assert state.settings["queueLimit"] == 250
        # defaults still present
        assert "customPrefix" in state.settings

    def test_uses_free_tier_fallback(self, svc):
        state = svc._state_from_payload({"settings": {}})
        assert state.tier == "free"

    def test_signature_preserved(self, svc):
        state = svc._state_from_payload({"settings": {}, "signature": "sig123"})
        assert state.signature == "sig123"
