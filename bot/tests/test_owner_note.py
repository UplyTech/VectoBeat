"""One private message per owner, once per occasion."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.services.owner_note_service import OwnerNote, occasion
from tests.session_world import World

NOW = datetime.now(timezone.utc)


def guild(number, owner, members, joined=NOW - timedelta(days=30)):
    return SimpleNamespace(id=number, owner_id=owner, name=f"Server {number}", member_count=members, me=SimpleNamespace(joined_at=joined), preferred_locale="de")


@pytest.fixture
def world(tmp_path):
    built = World(tmp_path)
    people = {number: SimpleNamespace(send=AsyncMock()) for number in (1, 2, 3)}
    built.bot.get_user = people.get
    built.people = people
    return built


@pytest.mark.asyncio
async def test_each_owner_gets_it_once(world):
    world.bot.guilds = [guild(10, 1, 5), guild(11, 1, 500), guild(12, 2, 9), guild(13, 3, 9, NOW + timedelta(days=1))]
    assert await OwnerNote(world.bot, 0).send_all("new-look") == 2
    world.people[1].send.assert_awaited_once()
    parts = world.people[1].send.await_args.kwargs
    assert "Server 11" in parts["view"].embed.description
    assert parts["view"].children[0].url.endswith("/control-panel?guild=11")
    world.people[3].send.assert_not_awaited()  # joined later, nothing is new there
    assert await OwnerNote(world.bot, 0).send_all("new-look") == 0


@pytest.mark.asyncio
async def test_closed_messages_do_not_stop_the_rest(world):
    world.people[1].send.side_effect = discord.Forbidden(MagicMock(status=403, reason=""), "closed")
    world.bot.guilds = [guild(10, 1, 50), guild(12, 2, 9)]
    assert await OwnerNote(world.bot, 0).send_all("new-look") == 1


def test_only_with_a_name(monkeypatch):
    assert occasion() == ""
    monkeypatch.setenv("OWNER_NOTE", " New-Look ")
    assert occasion() == "new-look"
    monkeypatch.setenv("OWNER_NOTE", "two words")
    assert occasion() == ""
