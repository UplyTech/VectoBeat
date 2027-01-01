"""The server setting ``skipMode`` decides what /skip, /voteskip and the panel do."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.services.panel_service import PanelError, PanelService
from src.services.server_settings.states import GuildSettingsState
from src.services.server_settings_service import ServerSettingsService
from src.configs.sections.services import ControlPanelAPIConfig
from tests.voteskip_kit import DJ_ROLE, Server, shown


def with_mode(server, mode):
    server.bot.server_settings = SimpleNamespace(skip_mode=AsyncMock(return_value=mode))
    return server


async def skip(server, user, **options):
    inter = server.interaction(user, **options)
    await server.cog.skip.callback(server.cog, inter)
    return shown(inter.response.send_message)


@pytest.mark.asyncio
@pytest.mark.parametrize("stored, expected", [("vote", "vote"), ("dj", "dj"), ("everyone", "everyone"), (None, "auto"), ("nonsense", "auto")])
async def test_unknown_values_change_nothing(stored, expected):
    service = ServerSettingsService(ControlPanelAPIConfig(enabled=True, base_url="https://vectobeat.test", api_key="k"))
    service.get_settings = AsyncMock(return_value=GuildSettingsState("free", {"skipMode": stored}, None))
    assert await service.skip_mode(1) == expected


@pytest.mark.asyncio
@pytest.mark.parametrize("dj_role, skips", [(True, 0), (False, 1)])
async def test_without_a_choice_the_dj_roles_decide_as_before(tmp_path, dj_role, skips):
    server = with_mode(Server(tmp_path, 1, 2, 3, dj_role=dj_role), "auto")
    await skip(server, 1)
    assert server.player.skips == skips


@pytest.mark.asyncio
async def test_everyone_may_skip_even_with_a_dj_role(tmp_path):
    server = with_mode(Server(tmp_path, 1, 2, 3), "everyone")
    await skip(server, 1)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_skip_counts_as_a_vote(tmp_path):
    server = with_mode(Server(tmp_path, 1, 2, 3, dj_role=False), "vote")
    assert "1 more vote is needed." in (await skip(server, 1))["view"].embed.description
    assert server.player.skips == 0
    await skip(server, 2)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_djs_do_not_wait_for_a_vote(tmp_path):
    server = with_mode(Server(tmp_path, 1, 2, 3), "vote")
    await skip(server, 1, roles=[DJ_ROLE])
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_dj_only_also_closes_the_vote(tmp_path):
    server = with_mode(Server(tmp_path, 1), "dj")
    assert "DJ role" in (await skip(server, 1))["text"]
    assert "DJ role" in (await server.vote(1))["text"]
    assert server.player.skips == 0
    await skip(server, 1, roles=[DJ_ROLE])
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_dj_only_without_a_role_leaves_it_to_admins(tmp_path):
    server = with_mode(Server(tmp_path, 1, dj_role=False), "dj")
    await skip(server, 1)
    assert server.player.skips == 0
    await skip(server, 1, admin=True)
    assert server.player.skips == 1


@pytest.mark.asyncio
async def test_unreachable_settings_do_not_break_skipping(tmp_path):
    server = Server(tmp_path, 1, dj_role=False)
    server.bot.server_settings = SimpleNamespace(skip_mode=AsyncMock(side_effect=TimeoutError))
    await skip(server, 1)
    assert server.player.skips == 1


def panel(mode, *, is_dj=False, member=True):
    player = MagicMock(is_connected=True, queue=[], skip=AsyncMock())
    player.fetch.return_value = None
    guild = MagicMock(id=1)
    guild.get_member.return_value = None
    missing = discord.NotFound(MagicMock(status=404), "unknown")
    guild.fetch_member = AsyncMock(return_value=MagicMock()) if member else AsyncMock(side_effect=missing)
    bot = MagicMock()
    bot.get_guild.return_value = guild
    bot.lavalink.player_manager.get.return_value = player
    bot.queue_sync.publish_state = AsyncMock()
    bot.server_settings.skip_mode = AsyncMock(return_value=mode)
    bot.dj_permissions.is_dj.return_value = is_dj
    bot.dj_permissions.record_action = AsyncMock()
    return PanelService(bot), player


@pytest.mark.asyncio
@pytest.mark.parametrize("mode, code", [("vote", "skip_by_vote"), ("dj", "skip_dj_only")])
async def test_the_panel_holds_team_members_to_the_rule(mode, code):
    for options in ({}, {"member": False}):
        service, player = panel(mode, **options)
        with pytest.raises(PanelError, match=code):
            await service.handle(1, "skip", {"actorId": "42", "teamMember": True})
        player.skip.assert_not_awaited()


@pytest.mark.asyncio
@pytest.mark.parametrize("mode, data, is_dj", [
    ("dj", {"actorId": "42"}, False),  # manages the server, checked by the website
    ("dj", {"actorId": "42", "teamMember": True}, True),
    ("everyone", {"actorId": "42", "teamMember": True}, False),
    ("auto", {"actorId": "42", "teamMember": True}, False),
])
async def test_the_panel_lets_the_others_skip(mode, data, is_dj):
    service, player = panel(mode, is_dj=is_dj)
    await service.handle(1, "skip", data)
    player.skip.assert_awaited_once()
