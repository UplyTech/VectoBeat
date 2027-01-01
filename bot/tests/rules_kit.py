"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

from tests.panel_world import song, world

JOIN_MOOD = {"when": "join", "then": "mood", "mood": "party"}

def rules_world(**more):
    service, bot, player = world(**more)
    bot.guilds[0].voice_channels = [SimpleNamespace(id=11, name="Living room", members=[], voice_states={7: object()})]
    player.greeting, player.starting = False, False
    service._starter_songs = AsyncMock(return_value=[song("Mix")])
    bot.panel = service
    bot.server_settings.tier = AsyncMock(return_value="starter")
    return service, bot, player, bot.guilds[0]


async def add(service, **rule):
    return await service.handle(1, "rule-save", rule)
