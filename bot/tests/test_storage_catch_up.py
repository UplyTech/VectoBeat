"""Storage without the website, and after a loss."""

import json

import pytest
from redis import RedisError
from tests.storage_kit import needs_redis

from tests.storage_records_kit import with_world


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
