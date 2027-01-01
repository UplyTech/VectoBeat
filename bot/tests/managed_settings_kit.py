"""Values that several files of this folder share."""

import pytest

from src.configs import managed, managed_fetch

KEY = "a-key-between-bot-and-website-123"
ANSWER = {"managed": True, "version": 4, "changed": True, "keys": ["DISCORD_TOKEN", "LAVALINK_HOST", "YOUTUBE_ENABLED"], "unreadable": [],
          "values": {"DISCORD_TOKEN": "secret.token.value", "YOUTUBE_ENABLED": "true"}}

@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    monkeypatch.setattr(managed, "CURRENT", managed.Managed())


def away(*_arguments, **_options):
    raise managed_fetch.Unreachable("status 503")
