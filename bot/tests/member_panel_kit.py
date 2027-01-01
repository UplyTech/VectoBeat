"""Values that several files of this folder share."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from tests.panel_service_kit import make, track

from src.services.member_panel_service import MemberPanelService
from src.services.panel_service import PanelError
from src.services.voting.rules import SongRules

BOT = 99

def panel(*people, access="take_part", add="everyone", skip="everyone", dj=False, member=True, rules=SongRules(), **options):
    _base, bot, player = make(**options)
    data = {}
    player.store.side_effect = data.__setitem__
    player.fetch.side_effect = lambda key, default=None: data.get(key, default)
    channel = SimpleNamespace(id=11, name="Living room", members=[], voice_states={user: object() for user in (*people, BOT)})
    guild = bot.guilds[0]
    guild.voice_channels = [channel]
    guild.get_channel.side_effect = lambda _id: channel
    guild.get_member.return_value = None
    gone = discord.NotFound(MagicMock(status=404), "unknown")
    guild.fetch_member = AsyncMock(return_value=MagicMock(id=1, display_name="Mia")) if member else AsyncMock(side_effect=gone)
    guild.query_members = AsyncMock(side_effect=lambda user_ids, **_: [SimpleNamespace(id=user, bot=user == BOT) for user in user_ids])
    bot.user = SimpleNamespace(id=BOT)
    bot.server_settings.member_access = AsyncMock(return_value=access)
    bot.server_settings.add_mode = AsyncMock(return_value=add)
    bot.server_settings.skip_mode = AsyncMock(return_value=skip)
    bot.server_settings.song_rules = AsyncMock(return_value=rules)
    bot.dj_permissions.is_dj.return_value = dj
    bot.dj_permissions.has_access.return_value = True
    bot.server_settings.check_queue_capacity.return_value = SimpleNamespace(allowed=True, remaining=9)
    bot.lavalink.get_tracks.return_value = SimpleNamespace(load_type="search", tracks=[track("Hit")])
    return MemberPanelService(bot), bot, player


async def refused(service, action, code, **data):
    with pytest.raises(PanelError, match=code):
        await service.handle(1, action, {"actorId": "1", **data})
