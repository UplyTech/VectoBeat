"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest
from tests.session_world import World


@pytest.fixture
def world(tmp_path):
    world = World(tmp_path)
    world.bot.intents = discord.Intents(message_content=True)
    world.bot.tree = SimpleNamespace(on_error=AsyncMock())
    world.played = []

    async def play(_cog, inter, query):
        world.played.append(query)
        await inter.response.send_message("Added")

    controls = SimpleNamespace(play=SimpleNamespace(callback=play))
    world.bot.get_cog = {"MusicControls": controls}.get
    world.bot.profile_manager.get(1).music_channel_id = "21"
    return world
