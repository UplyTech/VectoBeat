"""The bot finds all its commands and events when it starts."""

import importlib

import pytest

from src.app.starting import extension_names
from src.main import VectoBeat


def test_every_file_with_commands_or_events_is_loaded() -> None:
    names = extension_names()
    assert {"src.commands.help_commands", "src.events.lifecycle_events"} <= set(names)
    assert [name for name in names if not hasattr(importlib.import_module(name), "setup")] == []


@pytest.mark.asyncio
async def test_all_of_them_fit_together() -> None:
    bot = VectoBeat()
    for name in extension_names():
        await bot.load_extension(name)
    commands = [command.qualified_name for command in bot.tree.walk_commands()]
    assert len(commands) == len(set(commands)) > 80
