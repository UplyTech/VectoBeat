"""Values that several files of this folder share."""

import pytest
from tests.session_world import World, song


@pytest.fixture
def world(tmp_path):
    return World(tmp_path)


async def start(world, title=None):
    if title:
        world.player.current = song(title)
    await world.session.started(world.player, world.player.current)
    world.session.messages.close()
