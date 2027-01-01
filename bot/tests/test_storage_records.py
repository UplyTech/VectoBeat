"""Copies in the database of the website."""

import json

from tests.storage_kit import needs_redis

from tests.storage_records_kit import with_world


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
