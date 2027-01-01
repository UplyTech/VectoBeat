"""One way to Redis: the prefix, moving older keys, and the second copy on the website."""

import pytest
from redis import RedisError

from src.configs.sections.storage import RedisConfig
from src.services.store.client import connect
from src.services.store.names import is_kept, with_prefix


def test_every_key_gets_the_prefix():
    assert with_prefix(("SET", "a", "1", "EX", 5)) == ("SET", "vectobeat:a", "1", "EX", 5)
    assert with_prefix(("DEL", "a", "b")) == ("DEL", "vectobeat:a", "vectobeat:b")
    assert with_prefix(("PING",)) == ("PING",)


def test_an_unknown_command_is_refused():
    for command in ("FLUSHDB", "KEYS", "EVAL", "SCAN"):
        with pytest.raises(RedisError):
            with_prefix((command, "a"))


def test_only_playlists_and_settings_of_servers_are_copied():
    assert all(is_kept(key) for key in ("playlist:1:a", "panel:schedule:1", "panel:rules:1", "panel:options:1", "panel:look:1"))
    assert not any(is_kept(key) for key in ("favorites:1", "playlist-share:X", "panel:stats:1:m:2026-12", "panel:greeting:1", "panel:history:1", "player:now:1"))


def test_the_user_reaches_the_connection():
    client = connect(RedisConfig(host="redis", username="vectobeat", password="x"))
    assert client.connection_pool.connection_kwargs["username"] == "vectobeat"
    assert connect(RedisConfig(username="")).connection_pool.connection_kwargs["username"] is None
