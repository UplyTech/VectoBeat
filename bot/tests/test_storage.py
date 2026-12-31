"""One way to Redis: the prefix, moving older keys, and the second copy on the website."""

import asyncio
import json
import os
from types import SimpleNamespace

import pytest
from aiohttp import web
from redis import RedisError

from src.configs.schema import RedisConfig
from src.services import storage
from src.services.storage import Records, connect, digest, is_kept, with_prefix

# A Redis that may be emptied, e.g. redis://:password@127.0.0.1:6379/15. CI has one, see .github/workflows/ci.yml.
ADDRESS = os.getenv("TEST_REDIS_URL", "")
needs_redis = pytest.mark.skipif(not ADDRESS, reason="TEST_REDIS_URL is not set")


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


class Website:
    """What /api/bot/records does, in memory."""

    def __init__(self):
        self.rows, self.away, self.asked = {}, False, []

    async def handle(self, request):
        assert request.headers["Authorization"] == "Bearer key"
        if self.away:
            return web.json_response({"error": "failed"}, status=503)
        if request.method == "GET":
            return web.json_response({"index": [[key, digest(value)] for key, (_kind, value) in self.rows.items()], "next": None})
        body = await request.json()
        self.asked.append(body)
        if "read" in body:
            return web.json_response({"records": [{"key": key, "kind": self.rows[key][0], "value": self.rows[key][1]} for key in body["read"] if key in self.rows]})
        for change in body["write"]:
            if change["value"] is None:
                self.rows.pop(change["key"], None)
            else:
                self.rows[change["key"]] = (change["kind"], change["value"])
        return web.json_response({"written": len(body["write"])})


def with_world(scenario):
    """Run ``scenario`` with an empty Redis and a website."""
    async def run():
        from urllib.parse import urlparse
        parts = urlparse(ADDRESS)
        config = RedisConfig(host=parts.hostname, port=parts.port or 6379, username=parts.username or None, password=parts.password, db=int(parts.path.strip("/") or 0))
        client = connect(config)
        plain = storage.redis.Redis(host=config.host, port=config.port, username=config.username, password=config.password, db=config.db, decode_responses=True)
        await plain.flushdb()
        website = Website()
        app = web.Application()
        app.router.add_route("*", storage.PATH, website.handle)
        runner = web.AppRunner(app)
        await runner.setup()
        site = web.TCPSite(runner, "127.0.0.1", 0)
        await site.start()
        port = site._server.sockets[0].getsockname()[1]
        records = Records(client, SimpleNamespace(enabled=True, base_url=f"http://127.0.0.1:{port}", api_key="key"))
        try:
            await scenario(client, plain, website, records)
        finally:
            await records.close()
            await runner.cleanup()
            await plain.flushdb()
            await client.aclose()
            await plain.aclose()
    asyncio.run(run())


@needs_redis
def test_all_commands_of_the_bot_work_below_the_prefix():
    async def scenario(client, plain, _website, _records):
        await client.set("a", "1", ex=50)
        await client.hset("h", mapping={"x": "1", "y": "2"})
        await client.lpush("l", "1", "2")
        await client.zadd("z", {"m": 1.0})
        await client.sadd("s", "m")
        assert (await client.get("a"), await client.hgetall("h"), await client.lrange("l", 0, -1), await client.zrevrange("z", 0, 5), await client.smembers("s")) \
            == ("1", {"x": "1", "y": "2"}, ["2", "1"], ["m"], {"m"})
        assert sorted([key async for key in client.scan_iter("*", count=2)]) == ["a", "h", "l", "s", "z"]
        assert all(key.startswith("vectobeat:") for key in await plain.keys("*"))
        async with client.pipeline(transaction=True) as pipe:
            await pipe.watch("a")
            assert await pipe.get("a") == "1"
            pipe.multi()
            pipe.set("a", "2")
            pipe.hincrby("h", "x", 4)
            assert await pipe.execute() == [True, 5]
        assert await plain.get("vectobeat:a") == "2"
    with_world(scenario)


@needs_redis
def test_older_keys_move_once_and_foreign_ones_stay():
    async def scenario(client, plain, _website, _records):
        await plain.set("playlist:1:friday", "[]")
        await plain.set("player:now:1", "x", ex=100)
        await plain.set("panel:options:1", "old")
        await plain.set("vectobeat:panel:options:1", "new")
        await plain.set("somebody-else", "1")
        assert await client.move_old_keys() == 2
        assert await client.get("playlist:1:friday") == "[]"
        assert 0 < await plain.ttl("vectobeat:player:now:1") <= 100
        assert await client.get("panel:options:1") == "new"
        assert await plain.get("somebody-else") == "1"
        await plain.set("playlist:1:late", "[]")
        assert await client.move_old_keys() == 0
    with_world(scenario)


@needs_redis
def test_changes_are_copied_and_a_lost_key_comes_back_before_it_is_used():
    async def scenario(client, plain, website, records):
        await records.start()
        await client.set("playlist:1:friday", '{"tracks": []}')
        await client.hset("panel:options:1", mapping={"a": "1", "b": "2"})
        await client.set("favorites:1", "x")
        await records.send()
        assert website.rows == {"playlist:1:friday": ("string", '{"tracks": []}'), "panel:options:1": ("hash", '{"a": "1", "b": "2"}')}

        await plain.delete("vectobeat:playlist:1:friday", "vectobeat:panel:options:1")  # what a full Redis does
        assert [key async for key in client.scan_iter("playlist:1:*")] == ["playlist:1:friday"]
        await client.hset("panel:options:1", "a", "9")
        assert await client.hgetall("panel:options:1") == {"a": "9", "b": "2"}, "nothing is written over half of it"

        await client.delete("playlist:1:friday")
        await records.send()
        assert await client.get("playlist:1:friday") is None
        assert list(website.rows) == ["panel:options:1"]
        assert json.loads(website.rows["panel:options:1"][1]) == {"a": "9", "b": "2"}
    with_world(scenario)


@needs_redis
def test_the_start_brings_back_what_is_missing_and_sends_what_is_new():
    async def scenario(client, plain, website, records):
        website.rows = {"playlist:1:lost": ("string", "[1]"), "playlist:1:same": ("string", "[2]"), "panel:rules:1": ("hash", '{"r": "1"}')}
        await plain.set("vectobeat:playlist:1:same", "[2]")
        await plain.set("vectobeat:playlist:1:only-here", "[3]")
        await records.start()
        await records.send()
        assert await client.get("playlist:1:lost") == "[1]"
        assert await client.hgetall("panel:rules:1") == {"r": "1"}
        assert website.rows["playlist:1:only-here"] == ("string", "[3]")
        written = [change["key"] for body in website.asked for change in body.get("write", [])]
        assert written == ["playlist:1:only-here"], "what is the same is not sent"
    with_world(scenario)


@needs_redis
def test_without_the_website_the_bot_goes_on_and_catches_up():
    async def scenario(client, plain, website, records):
        website.away = True
        website.rows = {"panel:options:1": ("hash", '{"a": "1", "b": "2"}')}
        await records.start()
        await client.hset("panel:options:1", "a", "9")  # Redis had lost it, and nobody knew
        await client.set("playlist:1:new", "[]")
        await records.send()
        assert "playlist:1:new" not in website.rows
        website.away = False
        await records.compare()
        await records.send()
        assert website.rows["playlist:1:new"] == ("string", "[]")
        assert json.loads(website.rows["panel:options:1"][1]) == {"a": "9", "b": "2"}
        website.away = True
        await plain.delete("vectobeat:playlist:1:new")
        with pytest.raises(RedisError):
            await client.get("playlist:1:new")
        await client.get("favorites:1")
    with_world(scenario)


@needs_redis
def test_a_key_lost_right_after_writing_does_not_delete_the_copy():
    async def scenario(client, plain, website, records):
        await records.start()
        await client.set("playlist:1:a", "[1]")
        await records.send()
        await client.set("playlist:1:a", "[1, 2]")
        await plain.delete("vectobeat:playlist:1:a")
        await records.send()
        assert website.rows["playlist:1:a"] == ("string", "[1]")
        assert await client.get("playlist:1:a") == "[1]"
    with_world(scenario)
