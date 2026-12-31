"""The very first song on a server is celebrated once, in the chat and in the Control Panel."""

import json
import time
from datetime import datetime, timedelta, timezone

import pytest

from src.services.first_song_service import CELEBRATE_SECONDS, celebrated, key_of
from tests.session_world import World, http_error, song
from tests.test_session import play

FIRST = "very first song"


@pytest.fixture
def world(tmp_path):
    made = World(tmp_path)
    made.configure(playerMessage="on_request")
    del made.redis.keys[key_of(1)]
    return made


def chat(world):
    return [message["content"] for message in world.text.messages.values() if FIRST in (message.get("content") or "")]


@pytest.mark.asyncio
async def test_the_first_song_gets_one_line_and_the_second_none(world):
    await play(world, "Low *Tide*", "Late Moon")
    assert len(chat(world)) == 1 and r"Low \*Tide\*" in chat(world)[0]
    news = await celebrated(world.redis, 1)
    assert news["title"] == "Low *Tide*" and abs(news["at"] / 1000 - time.time()) < 5


@pytest.mark.asyncio
async def test_the_entry_of_this_very_song_may_already_be_in_the_history(world):
    await world.redis.lpush("panel:history:1", "{}")
    await world.redis.set("panel:stats:1:since", datetime.now(timezone.utc).isoformat())
    await play(world, "Low Tide")
    assert len(chat(world)) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("songs, age", [(3, 0), (1, 3)])
async def test_servers_that_know_the_bot_are_left_alone(world, songs, age):
    for _ in range(songs):
        await world.redis.lpush("panel:history:1", "{}")
    await world.redis.set("panel:stats:1:since", (datetime.now(timezone.utc) - timedelta(days=age)).isoformat())
    await play(world, "Low Tide")
    assert chat(world) == [] and await celebrated(world.redis, 1) is None
    assert await world.redis.get(key_of(1))  # marked, so that nobody has to look again


@pytest.mark.asyncio
async def test_nothing_happens_twice_after_a_restart_or_without_the_right_to_write(world, tmp_path):
    world.text.fail["text"] = http_error()
    await play(world, "Low Tide")
    world.text.fail.clear()
    world.session.first_song._known.clear()
    await play(world, "Late Moon")
    assert chat(world) == []


@pytest.mark.asyncio
async def test_after_a_day_it_is_no_news_any_more(world):
    await world.redis.set(key_of(1), json.dumps({"title": "Low Tide", "at": time.time() - CELEBRATE_SECONDS - 1}))
    assert await celebrated(world.redis, 1) is None


@pytest.mark.asyncio
async def test_a_quiz_does_not_give_its_first_answer_away(world):
    world.player.store("quiz", True)
    await world.session.started(world.player, song("Secret"))
    assert chat(world) == []
