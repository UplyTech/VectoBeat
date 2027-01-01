"""The licence: who may run VectoBeat in public, and what happens without one."""

from datetime import datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from src.licensing import keys
from src.licensing.checking import Checker, create_client
from src.licensing.decision import Standing
from src.licensing.identity import application_id
from src.licensing.local_mode import may_serve, served
from src.licensing.service import Licensing
from tests.licence_server import NUMBER, LicenceServer, bot_token

OURS, FOREIGN = "123456789012345678", "999999999999999999"


@pytest.fixture
def server() -> LicenceServer:
    return LicenceServer()


def checker(server: LicenceServer, folder, application: str = OURS, key: str = "VBS-TEST") -> Checker:
    env = {"VECTOBEAT_LICENSE_KEY": key, "LICENSE_PUBLIC_KEYS": f"{NUMBER}:{server.public}"}
    return Checker(create_client(env, application, "2.3.4", folder, send=server.send, now=server.clock), key)


def test_a_licence_is_fetched_once_and_then_stored(server, tmp_path) -> None:
    assert checker(server, tmp_path).check() == Standing(True, "licensed")
    assert checker(server, tmp_path).check().public
    assert server.calls == ["activate"]
    assert b"VBS-TEST" not in next(tmp_path.glob("licence-*.sealed")).read_bytes()


def test_without_a_key_it_is_local_mode_and_nobody_is_asked(server, tmp_path) -> None:
    assert checker(server, tmp_path, key="").check() == Standing(False, "no_key")
    assert server.calls == []


def test_another_bot_gets_nothing_neither_with_the_key_nor_with_the_file(server, tmp_path) -> None:
    checker(server, tmp_path).check()
    copied = checker(server, tmp_path, FOREIGN).check()
    assert (copied.public, copied.reason) == (False, "seat_limit")


def test_an_outage_does_not_stop_a_licensed_bot_however_long(server, tmp_path) -> None:
    mine = checker(server, tmp_path)
    mine.check()
    server.away = True
    server.now += timedelta(days=400)
    assert mine.check() == Standing(True, "licensed", "not_checked")
    assert checker(server, tmp_path).check() == Standing(True, "licensed", "not_checked")
    server.away = False
    assert mine.check() == Standing(True, "licensed")


@pytest.mark.parametrize("before", [True, False])
def test_a_revoked_licence_ends_it_also_after_a_restart(server, tmp_path, before) -> None:
    mine = checker(server, tmp_path)
    mine.check()
    server.now += timedelta(days=1)
    server.refusal = (403, "ForbiddenError")
    assert mine.check() == Standing(False, "ForbiddenError", "locked")
    if before:
        server.refusal, server.away = None, True
        assert not checker(server, tmp_path).check().public


def test_an_error_page_in_between_is_no_refusal(server, tmp_path) -> None:
    mine = checker(server, tmp_path)
    mine.check()
    server.now += timedelta(days=1)
    server.refusal = (403, "api_error")
    assert mine.check().public


def test_an_expired_licence_ends(server, tmp_path) -> None:
    server.expires = server.now + timedelta(days=3)
    mine = checker(server, tmp_path)
    assert mine.check().public
    server.away = True
    server.now += timedelta(days=30)
    assert mine.check() == Standing(False, "expired", "locked")


def test_only_answers_signed_by_uplytech_count(server, tmp_path) -> None:
    server.signed = False
    assert checker(server, tmp_path).check().reason == "bad_signature"
    server.signed, server.private = True, LicenceServer().private
    assert not checker(server, tmp_path).check().public


def test_the_environment_cannot_add_keys_to_the_built_in_ones(monkeypatch) -> None:
    foreign = {"LICENSE_PUBLIC_KEYS": "mine:" + "a" * 43}
    assert keys.public_keys(foreign) == {"mine": "a" * 43}
    monkeypatch.setattr(keys, "BUILT_IN", {"lk": "b" * 43})
    assert keys.public_keys(foreign) == {"lk": "b" * 43}


def test_the_application_comes_from_the_token() -> None:
    assert application_id(bot_token(OURS)) == OURS
    assert application_id("nonsense") is None


def guild(number: int, day: int):
    return SimpleNamespace(id=number, me=SimpleNamespace(joined_at=datetime(2026, 1, day, tzinfo=timezone.utc)))


@pytest.mark.asyncio
async def test_local_mode_keeps_to_the_first_server_and_says_why(tmp_path) -> None:
    bot = SimpleNamespace(guilds=[guild(5, 9), guild(7, 2)])
    bot.licensing = Licensing(bot, {}, bot_token(OURS), tmp_path)
    await bot.licensing.look()
    assert [may_serve(bot, number) for number in (7, 5, None)] == [True, False, True]

    inter = SimpleNamespace(client=bot, guild_id=5, guild_locale="de", locale="de", guild=None, response=SimpleNamespace(send_message=AsyncMock()))
    assert await served(inter) is False
    assert "Lizenz" in inter.response.send_message.call_args.kwargs["view"].text
    bot.licensing.standing = Standing(True, "licensed")
    assert await served(inter) and may_serve(bot, 5)


@pytest.mark.asyncio
async def test_a_broken_check_changes_nothing(server, tmp_path) -> None:
    licensing = Licensing(SimpleNamespace(guilds=[]), {}, bot_token(OURS), tmp_path)
    licensing.standing = Standing(True, "licensed")
    licensing.checker.check = None  # type: ignore[union-attr, assignment]
    await licensing.look()
    assert licensing.standing.public
