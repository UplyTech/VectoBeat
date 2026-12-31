"""Settings from the Control Panel: fetched before the bot starts, never logged, and never waited for without end."""

import asyncio
import json
import logging
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.configs import managed
from src.services.managed_settings_service import ManagedSettings
from src.services.watch_service import Watch

KEY = "a-key-between-bot-and-website-123"
ANSWER = {"managed": True, "version": 4, "changed": True, "keys": ["DISCORD_TOKEN", "LAVALINK_HOST", "YOUTUBE_ENABLED"], "unreadable": [],
          "values": {"DISCORD_TOKEN": "secret.token.value", "YOUTUBE_ENABLED": "true"}}


@pytest.fixture(autouse=True)
def fresh(monkeypatch):
    monkeypatch.setattr(managed, "CURRENT", managed.Managed())


class Clock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


def env(**more):
    return {"CONTROL_PANEL_API_KEY": KEY, "CONTROL_PANEL_API_BASE_URL": "http://frontend:3060", **more}


def load(environment, ask, tmp_path, clock=None):
    clock = clock or Clock()
    return managed.load(environment, store=tmp_path / "settings.sealed", ask=ask, sleep=clock.sleep, clock=clock)


def away(*_arguments, **_options):
    raise managed.Unreachable("status 503")


def test_the_panel_counts_and_the_env_is_ignored(tmp_path, caplog):
    values = env(DISCORD_TOKEN="old.from.env", LAVALINK_HOST="old-host", REDIS_PASSWORD="stays")
    with caplog.at_level(logging.DEBUG):
        assert load(values, lambda *_a, **_o: ANSWER, tmp_path)
    assert values["DISCORD_TOKEN"] == "secret.token.value"
    assert "LAVALINK_HOST" not in values, "empty in the panel means standard, not the .env"
    assert values["REDIS_PASSWORD"] == "stays"
    assert "DISCORD_TOKEN" in caplog.text and "LAVALINK_HOST" in caplog.text
    for secret in ("secret.token.value", "old.from.env", "old-host", KEY):
        assert secret not in caplog.text


def test_not_managed_yet_the_env_counts(tmp_path):
    values = env(DISCORD_TOKEN="from.env")
    assert not load(values, lambda *_a, **_o: {"managed": False}, tmp_path)
    assert values["DISCORD_TOKEN"] == "from.env"


def test_without_a_key_nobody_is_asked(tmp_path):
    values = {"DISCORD_TOKEN": "from.env"}
    assert not load(values, away, tmp_path)
    assert values == {"DISCORD_TOKEN": "from.env"}


def test_first_start_without_the_website_ends_after_a_while(tmp_path):
    clock = Clock()
    with pytest.raises(SystemExit) as stop:
        load(env(), away, tmp_path, clock)
    assert clock.now <= managed.WAIT_SECONDS
    assert "gives no settings" in str(stop.value)
    assert KEY not in str(stop.value)


def test_the_website_may_come_a_little_later(tmp_path):
    tries = []

    def ask(*_arguments, **_options):
        tries.append(1)
        return ANSWER if len(tries) == 4 else away()
    assert load(env(), ask, tmp_path)


def test_a_wrong_key_is_no_reason_to_wait(tmp_path):
    clock = Clock()

    def ask(*_arguments, **_options):
        raise managed.Refused("no")
    with pytest.raises(SystemExit):
        load(env(), ask, tmp_path, clock)
    assert clock.now == 0


def test_the_last_answer_is_stored_encrypted_and_helps_without_the_website(tmp_path):
    load(env(), lambda *_a, **_o: ANSWER, tmp_path)
    store = tmp_path / "settings.sealed"
    assert b"secret" not in store.read_bytes() and b"DISCORD" not in store.read_bytes()
    assert store.stat().st_mode & 0o077 == 0
    values = env()
    clock = Clock()
    assert load(values, away, tmp_path, clock)
    assert values["DISCORD_TOKEN"] == "secret.token.value"
    assert clock.now <= managed.WAIT_WITH_STORE_SECONDS
    assert managed.kept("another-key-another-key", store) is None
    store.write_bytes(b"broken")
    assert managed.kept(KEY, store) is None


def test_tests_and_tools_never_ask():
    assert not managed._is_bot()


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
    assert managed.fetch(address, KEY, start=True) == ANSWER
    assert website.seen == [("/api/bot/settings?start=1", f"Bearer {KEY}")]
    for status, body, kind in ((401, {}, managed.Refused), (403, {}, managed.Refused), (404, {}, managed.Unreachable), (503, {}, managed.Unreachable),
                               (302, {}, managed.Unreachable), (200, {"managed": True}, managed.Unreachable), (200, {**ANSWER, "values": {"PATH": "x"}}, managed.Unreachable)):
        website.answer = (status, body)
        with pytest.raises(kind):
            managed.fetch(address, KEY)
    assert "/elsewhere" not in [path for path, _key in website.seen]
    with pytest.raises(managed.Refused):
        managed.fetch("file:///etc/passwd", KEY)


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
    monkeypatch.setattr(managed, "fetch", fetch)
    monkeypatch.setattr(managed, "keep", lambda *_arguments: None)

    async def scenario():
        bot = SimpleNamespace(watch=SimpleNamespace(renew=AsyncMock()), search_cache=SimpleNamespace(clear=lambda: None))
        service = ManagedSettings(bot, SimpleNamespace(api_key=KEY, base_url="http://x"))
        assert await service.refresh()
        assert os.environ["YOUTUBE_ENABLED"] == "true" and "LAVALINK_HOST" not in os.environ
        bot.watch.renew.assert_awaited_once()
        assert not await service.refresh()
        monkeypatch.setattr(managed, "fetch", away)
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
