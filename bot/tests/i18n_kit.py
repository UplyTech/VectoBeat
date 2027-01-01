"""Values that several files of this folder share."""

from types import SimpleNamespace

import pytest

from src.services.profile_service import GuildProfileManager
from src.utils import i18n, translation_reports


@pytest.fixture
def catalogues(monkeypatch):
    """Replace the language files for one test."""
    fake = {"de": {"Hi {name}": "Hallo {name}"}, "es": {"Hi {name}": ""}, "xx": {}}
    monkeypatch.setattr(i18n, "_catalogues", fake)
    monkeypatch.setattr(i18n, "_online", {"de", "es", "xx"})
    monkeypatch.setattr(translation_reports, "_reported", set())
    return fake


def _interaction(server="auto", locale="en-US", guild_locale="en-US"):
    profiles = GuildProfileManager()
    profiles.get(1).language = server
    guild = SimpleNamespace(id=1, preferred_locale=guild_locale)
    return SimpleNamespace(
        client=SimpleNamespace(profile_manager=profiles), guild=guild, locale=locale, guild_locale=guild_locale
    )
