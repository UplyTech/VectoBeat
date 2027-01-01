"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
from tests.panel_world import world

from src.configs.sections.core import CommunityConfig
from src.configs.sections.services import ControlPanelAPIConfig
from src.services.community_service import CommunityService

FORUM, IDEAS = 700, 701

def community(answers=None, *, notice="private", roles=None):
    """Return the service, the bot and what was sent to the website."""
    panel, bot, player = world()
    home = bot.guilds[0]
    channels = {}
    for channel_id in (FORUM, IDEAS):
        channel = MagicMock(spec=discord.TextChannel, id=channel_id)
        message = MagicMock(id=channel_id + 1000)
        message.create_thread = AsyncMock(return_value=MagicMock(id=9000, send=AsyncMock()))
        channel.send = AsyncMock(return_value=message)
        channels[channel_id] = channel
    home.get_channel = channels.get
    home.owner_id = 77
    user = MagicMock(send=AsyncMock())
    bot.fetch_user = AsyncMock(return_value=user)
    bot.get_guild = lambda guild_id: home if guild_id == home.id else None
    bot.panel = panel
    bot.server_settings.get_settings = AsyncMock(return_value=SimpleNamespace(tier="free", settings={"achievementNotice": notice}))
    service = CommunityService(bot, CommunityConfig(guild_id=home.id, forum_channel_id=FORUM, ideas_channel_id=IDEAS, roles=roles or {}), ControlPanelAPIConfig(enabled=True))
    sent = []

    async def ask(action, **data):
        sent.append((action, data))
        return (answers or {}).get(action, {"ok": True})

    service.ask = ask
    bot.community = service
    return service, bot, home, channels, user, sent
