"""Settings that change while the bot runs."""

import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.configs import managed, managed_fetch, managed_store
from src.services.managed_settings_service import ManagedSettings
from src.services.watch_service import Watch
from tests.managed_settings_kit import ANSWER, KEY, away, fresh


@pytest.fixture
def website():
    seen = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            seen.append((self.path, self.headers.get("Authorization")))
            status, body = self.server.answer
            self.send_response(status)
            if status == 302:
                self.send_header("Location", "/elsewhere")
            self.end_headers()
            self.wfile.write(json.dumps(body).encode())

        def log_message(self, *_arguments):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    server.answer, server.seen = (200, ANSWER), seen
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield server
    server.shutdown()
    server.server_close()


def test_the_question_carries_the_key_only_in_its_header(website):
    address = f"http://127.0.0.1:{website.server_port}"
    assert managed_fetch.fetch(address, KEY, start=True) == ANSWER
    assert website.seen == [("/api/bot/settings?start=1", f"Bearer {KEY}")]
    for status, body, kind in ((401, {}, managed_fetch.Refused), (403, {}, managed_fetch.Refused), (404, {}, managed_fetch.Unreachable), (503, {}, managed_fetch.Unreachable),
                               (302, {}, managed_fetch.Unreachable), (200, {"managed": True}, managed_fetch.Unreachable), (200, {**ANSWER, "values": {"PATH": "x"}}, managed_fetch.Unreachable)):
        website.answer = (status, body)
        with pytest.raises(kind):
            managed_fetch.fetch(address, KEY)
    assert "/elsewhere" not in [path for path, _key in website.seen]
    with pytest.raises(managed_fetch.Refused):
        managed_fetch.fetch("file:///etc/passwd", KEY)


def test_new_values_count_without_a_restart(monkeypatch, tmp_path):
    import os
    for name in ANSWER["keys"]:
        monkeypatch.setenv(name, "old")
    monkeypatch.setenv("YOUTUBE_ENABLED", "false")
    managed.CURRENT.version = 3
    asked = []

    def fetch(_base, _key, **options):
        asked.append(options)
        return ANSWER if options["version"] == 3 else {"managed": True, "version": 4, "changed": False}
    monkeypatch.setattr(managed_fetch, "fetch", fetch)
    monkeypatch.setattr(managed_store, "keep", lambda *_arguments: None)

    async def scenario():
        bot = SimpleNamespace(watch=SimpleNamespace(renew=AsyncMock()), search_cache=SimpleNamespace(clear=lambda: None))
        service = ManagedSettings(bot, SimpleNamespace(api_key=KEY, base_url="http://x"))
        assert await service.refresh()
        assert os.environ["YOUTUBE_ENABLED"] == "true" and "LAVALINK_HOST" not in os.environ
        bot.watch.renew.assert_awaited_once()
        assert not await service.refresh()
        monkeypatch.setattr(managed_fetch, "fetch", away)
        assert not await service.refresh()
        assert os.environ["YOUTUBE_ENABLED"] == "true"
    asyncio.run(scenario())
    assert [entry["version"] for entry in asked] == [3, 4]


def test_a_new_alarm_channel_counts_at_once(monkeypatch):
    async def scenario():
        bot = SimpleNamespace(community=SimpleNamespace(api=SimpleNamespace(enabled=True, base_url="http://x")), wait_until_ready=AsyncMock())
        monkeypatch.delenv("TEAM_ALERT_WEBHOOK", raising=False)
        watch = Watch(bot)
        await watch.start()
        assert watch._task is None
        monkeypatch.setenv("TEAM_ALERT_WEBHOOK", "https://discord.com/api/webhooks/1/abc")
        await watch.renew()
        assert watch.webhook and watch._task is not None
        monkeypatch.delenv("TEAM_ALERT_WEBHOOK")
        await watch.renew()
        assert watch._task is None and watch._session is None
    asyncio.run(scenario())
