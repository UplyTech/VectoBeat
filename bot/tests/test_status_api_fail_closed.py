"""The status API fails closed: no key means no access to reconcile or control."""

import json
from unittest.mock import AsyncMock, MagicMock, patch

import discord
import pytest

from src.configs.sections.services import StatusAPIConfig
from src.services.status_api_service import StatusAPIService


def _service(api_key, allow_unauthenticated=False):
    cfg = StatusAPIConfig(enabled=True, port=3051, api_key=api_key, allow_unauthenticated=allow_unauthenticated)
    with patch("src.services.status_api_service.CONFIG") as mock_cfg:
        mock_cfg.bot.command_prefix = "!"
        service = StatusAPIService(MagicMock(), cfg)
    service._snapshot = AsyncMock(return_value={"status": "ok"})
    return service


def _request(headers=None, query=None):
    req = AsyncMock()
    req.headers = headers or {}
    req.query = query or {}
    req.match_info = {"action": "restart"}
    req.json = AsyncMock(return_value={})
    return req


WRITE_HANDLERS = ["_handle_guild_action", "_handle_reconcile", "_handle_reconcile_settings", "_handle_reconcile_defaults", "_handle_control_action"]


@pytest.mark.asyncio
@pytest.mark.parametrize("handler", WRITE_HANDLERS)
@pytest.mark.parametrize("api_key", ["", None])
async def test_write_endpoints_refuse_without_a_configured_key(handler, api_key):
    service = _service(api_key)
    resp = await getattr(service, handler)(_request(headers={"Authorization": "Bearer "}))
    assert resp.status == 401


@pytest.mark.asyncio
@pytest.mark.parametrize("handler", WRITE_HANDLERS)
async def test_allow_unauthenticated_does_not_open_write_endpoints(handler):
    service = _service("status-key", allow_unauthenticated=True)
    resp = await getattr(service, handler)(_request())
    assert resp.status == 401


@pytest.mark.asyncio
async def test_status_without_key_is_closed_unless_explicitly_opened():
    assert (await _service("")._handle_status(_request())).status == 401
    assert getattr(await _service("", allow_unauthenticated=True)._handle_status(_request()), "status", 200) == 200


@pytest.mark.asyncio
async def test_key_is_checked_exactly():
    service = _service("status-key")
    assert (await service._handle_status(_request(headers={"Authorization": "Bearer status-key-x"}))).status == 401
    assert (await service._handle_status(_request(headers={"Authorization": "Bearer status-ke"}))).status == 401
    assert getattr(await service._handle_status(_request(headers={"Authorization": "Bearer status-key"})), "status", 200) == 200


@pytest.mark.asyncio
@pytest.mark.parametrize("param", ["token", "key", "api_key"])
async def test_key_in_the_query_string_is_not_accepted(param):
    # A key in the URL ends up in access and proxy logs; only the header counts.
    service = _service("status-key")
    assert (await service._handle_status(_request(query={param: "status-key"}))).status == 401
    assert (await service._handle_reconcile(_request(query={param: "status-key"}))).status == 401


def test_comparison_is_constant_time():
    from pathlib import Path

    folder = Path(__file__).resolve().parents[1] / "src" / "services" / "status_api"
    text = "".join(path.read_text("utf-8") for path in folder.glob("*.py"))
    assert "hmac.compare_digest" in text
    assert 'auth_header != f"Bearer' not in text


@pytest.mark.asyncio
async def test_restart_ends_the_process_and_stop_says_when_nothing_is_set_up():
    service = _service("status-key")
    request = _request(headers={"Authorization": "Bearer status-key"})
    with patch("src.services.status_api_service.asyncio.get_running_loop") as loop:
        assert (await service._handle_control_action(request)).status == 200
    delay, _, _, sent = loop.return_value.call_later.call_args.args
    assert delay >= 0.5 and sent.name == "SIGTERM"
    request.match_info = {"action": "stop"}
    assert (await service._handle_control_action(request)).status == 409


@pytest.mark.asyncio
async def test_without_the_key_only_numbers_are_shown():
    service = _service("status-key", allow_unauthenticated=True)
    service._snapshot = AsyncMock(return_value={
        "guildCount": 1, "guilds": [{"name": "Secret"}], "servers": [], "guildIds": ["1"], "knownGuildIds": ["1"],
        "playersDetail": [{"currentTrack": {"title": "Song"}}], "listenerDetail": [{"channelName": "Talk"}], "nodes": [],
    })
    assert json.loads((await service._handle_status(_request())).body) == {"guildCount": 1}
    known = json.loads((await service._handle_status(_request(headers={"Authorization": "Bearer status-key"}))).body)
    assert known["guilds"] == [{"name": "Secret"}]


@pytest.mark.asyncio
async def test_the_container_check_needs_no_key_and_tells_nothing():
    answer = await _service("status-key")._handle_health(_request())
    assert (answer.status, json.loads(answer.body)) == (200, {"ok": True})


@pytest.mark.parametrize("may", [True, False])
def test_administrators_are_known_although_no_members_are_kept(monkeypatch, may):
    from src.commands.compliance_commands import ComplianceCommands
    from src.utils import security

    monkeypatch.setattr(security, "_scope_ids", lambda _scope: [42])
    member = MagicMock(spec=discord.Member, id=7)
    member.guild_permissions.administrator = may
    inter = MagicMock(user=member)
    inter.guild.get_member.return_value = None
    assert ComplianceCommands(MagicMock())._is_admin(inter) is may
