"""Whether the bot may read messages."""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import pytest

from src.app import intents, launching
import src.main as main


# ------------------------------------------------------------------ message content intent
@pytest.mark.asyncio
@pytest.mark.parametrize("answer, expected", [
    ({"flags": 1 << 18}, True), ({"flags": 1 << 19}, True), ({"flags": 1 << 15}, False), ({}, False), (RuntimeError("down"), False),
])
async def test_the_bot_asks_whether_it_may_read_messages(answer, expected):
    http = SimpleNamespace(application_info=AsyncMock(side_effect=[answer]))
    assert await intents.may_read_messages(http) is expected


@pytest.mark.asyncio
@pytest.mark.parametrize("wanted, granted, expected", [(True, True, True), (True, False, False), (False, True, False)])
async def test_the_bot_starts_without_the_intent(monkeypatch, wanted, granted, expected):
    started = []
    http = MagicMock(static_login=AsyncMock(), request=AsyncMock(return_value=[]), close=AsyncMock())
    monkeypatch.setattr(launching, "HTTPClient", lambda **_: http)
    monkeypatch.setattr(launching, "may_read_messages", AsyncMock(return_value=granted))
    monkeypatch.setattr(intents.INTENTS, "message_content", wanted)
    create = lambda **_: SimpleNamespace(start=AsyncMock(side_effect=lambda _token: started.append(intents.INTENTS.message_content)))
    await launching.launch(create, "token")
    assert started == [expected]


@pytest.mark.asyncio
async def test_no_messages_are_kept_in_memory():
    bot = main.VectoBeat()
    assert bot._connection._messages is None
    await bot.on_message(MagicMock())  # the text commands of discord.py are not used
