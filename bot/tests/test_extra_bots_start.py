"""Starting further bots, and steering them from the website."""

from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from tests.extra_bots_kit import Extra
from tests.panel_service_kit import make
from tests.session_world import BOT, song

from src.services import seats
from src.services.extra.bot import ExtraBot
from src.services.extra_bots import ExtraBots
from src.services.panel_errors import PanelError


# ---------------------------------------------------------------------- the Control Panel
@pytest.mark.asyncio
async def test_the_panel_steers_the_chosen_bot():
    service, bot, player = make(current=song("Main"))
    two = Extra(2)
    two.play_in(12)
    second = two.players[1]
    second.set_pause = AsyncMock()
    bot.extras = ExtraBots(bot, [], [])
    bot.extras.bots = [two]
    plain = bot.lavalink
    type(bot).lavalink = property(lambda _bot: seats.current().lavalink if seats.current() else plain)
    await service.handle(1, "pause", {"player": 2})
    second.set_pause.assert_awaited_once_with(True)
    player.set_pause.assert_not_awaited()
    rows = (await service.handle(1, "state", {}))["players"]
    assert [(row["number"], row["channelId"], row["song"]) for row in rows] == [(1, "11", "Main"), (2, "12", "Elsewhere")]
    assert rows[1]["invite"].endswith("&guild_id=1")
    with pytest.raises(PanelError, match="extra_bot_gone"):
        await service.handle(1, "pause", {"player": 7})


# ---------------------------------------------------------------------- starting
@pytest.mark.asyncio
async def test_a_wrong_token_does_not_stop_the_others(monkeypatch):
    ended = AsyncMock()

    async def begin(self, token, _nodes):
        if token == "wrong":
            raise discord.LoginFailure("no")

    monkeypatch.setattr(ExtraBot, "begin", begin)
    monkeypatch.setattr(ExtraBot, "finish", ended)
    main = MagicMock()
    bots = ExtraBots(main, ["wrong", "right", "right"], [])
    await bots.start()
    await bots._task
    assert [extra.number for extra in bots.bots] == [3]
    ended.assert_awaited_once()


@pytest.mark.asyncio
async def test_no_tokens_no_further_bots():
    bots = ExtraBots(MagicMock(), [], [])
    await bots.start()
    assert bots._task is None and bots.bots == []


def test_the_real_client_wants_no_messages_and_no_members():
    extra = ExtraBot(MagicMock(), 2)
    assert {name for name, on in extra.intents if on} == {"guilds", "voice_states"}
    assert BOT and "scope=bot" in extra.invite and "applications.commands" not in extra.invite
