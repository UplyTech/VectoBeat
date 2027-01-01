"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest
from tests.session_world import World


@pytest.fixture
def world(tmp_path):
    world = World(tmp_path)
    world.controls = SimpleNamespace(
        _throttle_command=AsyncMock(return_value=True), come_along=AsyncMock(return_value=world.player),
        add_songs=AsyncMock(return_value=1), _require_dj=MagicMock(return_value=None))
    world.bot.get_cog = {"MusicControls": world.controls}.get
    return world


def interaction(world, user=7):
    done = []

    async def answer(*_args, **_kwargs):
        done.append(True)

    return SimpleNamespace(
        client=world.bot, guild=world.guild, user=SimpleNamespace(id=user), locale="en-US", guild_locale="en-US", channel=world.text,
        response=SimpleNamespace(send_message=AsyncMock(side_effect=answer), defer=AsyncMock(side_effect=answer), is_done=lambda: bool(done), edit_message=AsyncMock()),
        followup=SimpleNamespace(send=AsyncMock(return_value=None)))
