"""How the player message moves on and ends."""

from unittest.mock import AsyncMock

import discord
import pytest

from src.services import player_message_service as service
from src.services.player_message import clock, common as player_message_common, shown
from tests.player_message_kit import start, world


@pytest.mark.asyncio
async def test_a_deleted_message_does_not_come_back_before_the_next_song(world):
    await start(world)
    world.text.messages.clear()
    world.player.position += 15_000
    assert not await world.session.messages.refresh(1)
    assert world.text.messages == {}
    await start(world, "Next")
    assert len(world.text.messages) == 1


@pytest.mark.asyncio
async def test_after_a_restart_the_old_message_goes(world):
    await start(world)
    world.session.messages._shown.clear()
    await start(world, "Next")
    assert list(world.text.messages) == [102]


@pytest.mark.asyncio
async def test_stop_removes_it(world):
    await start(world)
    world.player.current = None
    await world.session.over(world.player)
    assert world.text.messages == {} and await world.redis.get("player:message:1") is None


@pytest.mark.asyncio
async def test_the_loop_waits_between_two_edits(world, monkeypatch):
    waits = []

    async def sleep(seconds):
        waits.append(seconds)
        world.player.current = None

    monkeypatch.setattr(clock, "UPDATE_SECONDS", 0.01)
    monkeypatch.setattr(service.asyncio, "sleep", sleep)
    await world.session.started(world.player, world.player.current)
    await world.session.messages._tasks[1]
    assert waits == [player_message_common.GAP_SECONDS] and player_message_common.GAP_SECONDS >= 2


@pytest.mark.asyncio
async def test_nothing_is_sent_without_the_right_to_write(world):
    world.text.rights = discord.Permissions(view_channel=True)
    await start(world)
    assert world.text.calls == []


def test_the_bar_moves_and_streams_have_none():
    assert shown.progress(0, 200_000, False, "en").startswith("`0:00` 🔘")
    assert shown.progress(200_000, 200_000, False, "en").endswith("🔘 `3:20`")
    assert shown.progress(5, 9_223_372_036_854_775_807, True, "en") == "🔴 Live"


@pytest.mark.asyncio
async def test_buttons_run_the_commands_with_their_rights(world, monkeypatch):
    from src.views import player_view
    from src.views import player_buttons
    from types import SimpleNamespace
    called = []

    def command(name):
        async def callback(_cog, _inter, *arguments):
            called.append((name, *arguments))
        return SimpleNamespace(callback=callback)

    controls = SimpleNamespace(**{name: command(name) for name in ("pause", "resume", "skip", "stop", "volume")})
    cogs = {"MusicControls": controls, "QueueCommands": SimpleNamespace(queue=command("queue")), "PrefixEvents": SimpleNamespace(lyrics=AsyncMock())}
    world.bot.get_cog = cogs.get
    inter = SimpleNamespace(
        client=world.bot, guild=world.guild, user=SimpleNamespace(id=7), locale="en-US", guild_locale="en-US",
        response=SimpleNamespace(is_done=lambda: False, send_message=AsyncMock()))
    for name in ("pause", "skip", "stop", "quieter", "queue", "lyrics"):
        await player_buttons.press(world.bot, inter, name)
    world.player.paused, world.player.volume = True, 195
    await player_buttons.press(world.bot, inter, "pause")
    await player_buttons.press(world.bot, inter, "louder")
    assert called == [("pause",), ("skip",), ("stop",), ("volume", 90), ("queue",), ("resume",), ("volume", 200)]
    cogs["PrefixEvents"].lyrics.assert_awaited_once_with(inter, private=True)
    await player_buttons.press(world.bot, inter, "heart")
    assert await world.bot.favorites.count(7) == 1
    assert inter.response.send_message.await_args.kwargs["ephemeral"] is True
    assert player_view.PlayerControls(world.bot, "de").is_persistent()
