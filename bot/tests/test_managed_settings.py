"""Settings from the Control Panel: fetched before the bot starts, never logged, and never waited for without end."""

import logging

import pytest

from src.configs import managed, managed_fetch, managed_store
from tests.managed_settings_kit import ANSWER, KEY, away, fresh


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
        raise managed_fetch.Refused("no")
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
    assert managed_store.kept("another-key-another-key", store) is None
    store.write_bytes(b"broken")
    assert managed_store.kept(KEY, store) is None


def test_tests_and_tools_never_ask():
    assert not managed._is_bot()
