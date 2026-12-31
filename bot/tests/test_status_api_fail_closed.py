"""The status API fails closed: no key means no access to reconcile or control."""

from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from src.configs.schema import StatusAPIConfig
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
    source = (StatusAPIService.__module__.replace(".", "/") + ".py")
    from pathlib import Path

    text = (Path(__file__).resolve().parents[1] / source).read_text(encoding="utf-8")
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
