"""The message with cover, progress and buttons."""

from unittest.mock import AsyncMock

import discord
import pytest

from src.services import player_message_service as service
from tests.session_world import World, http_error, song


@pytest.fixture
def world(tmp_path):
    return World(tmp_path)


async def start(world, title=None):
    if title:
        world.player.current = song(title)
    await world.session.started(world.player, world.player.current)
    world.session.messages.close()


@pytest.mark.asyncio
async def test_it_shows_cover_progress_next_songs_and_who_asked(world):
    world.configure(brandingAccentColor="#123456")
    await start(world)
    view = world.text.messages[101]["view"]
    kinds = {type(item) for item in view.walk_children()}
    assert {discord.ui.Container, discord.ui.MediaGallery, discord.ui.Section, discord.ui.Thumbnail, discord.ui.ActionRow} <= kinds
    assert view.children[0].accent_colour == 0x123456
    text = world.text.text()
    assert "Song" in text and "0:50" in text and "3:20" in text and "Kaya" in text
    assert "Two" in text and "Four" in text and "Five" not in text and "1 more" in text
    assert {button.custom_id for button in world.text.buttons()} == {
        f"vb:player:{name}" for name in ("pause", "skip", "stop", "quieter", "louder", "queue", "lyrics", "heart")}
    assert view.is_finished()  # otherwise every message would stay in memory; the persistent view answers


@pytest.mark.asyncio
async def test_without_components_v2_the_embed_is_sent(world):
    world.text.fail["layout"] = http_error()
    await start(world)
    message = world.text.messages[101]
    assert message["view"].embed.title == "Song" and len(world.text.buttons()) == 8
    world.player.paused = True
    await world.session.messages.refresh(1)
    assert world.text.messages[101]["view"].embed and world.text.calls[-1] == ("edit", 101)


@pytest.mark.asyncio
async def test_one_message_updates_itself_and_moves_down_if_somebody_wrote(world):
    await start(world)
    await start(world, "Next")
    assert list(world.text.messages) == [101] and "Next" in world.text.text()
    await world.text.send("chat")
    await start(world, "Third")
    assert list(world.text.messages) == [102, 103] and "Third" in world.text.text()


@pytest.mark.asyncio
async def test_one_per_song_leaves_the_old_ones_without_buttons(world):
    world.configure(playerMessage="per_song")
    await start(world)
    await start(world, "Next")
    assert list(world.text.messages) == [101, 102]
    assert world.text.buttons(101) == [] and len(world.text.buttons(102)) == 8


@pytest.mark.asyncio
async def test_only_on_request(world):
    world.configure(playerMessage="on_request")
    await start(world)
    assert world.text.messages == {}
    assert await world.session.messages.show(world.player, world.text)
    await start(world, "Next")
    assert list(world.text.messages) == [101] and "Next" in world.text.text()


@pytest.mark.asyncio
async def test_it_is_only_edited_when_something_changed(world):
    await start(world)
    before = len(world.text.calls)
    assert await world.session.messages.refresh(1)
    assert len(world.text.calls) == before
    world.player.position += 15_000
    await world.session.messages.refresh(1)
    assert len(world.text.calls) == before + 1
    world.player.current = None
    assert not await world.session.messages.refresh(1)  # ends the loop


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

    monkeypatch.setattr(service, "UPDATE_SECONDS", 0.01)
    monkeypatch.setattr(service.asyncio, "sleep", sleep)
    await world.session.started(world.player, world.player.current)
    await world.session.messages._tasks[1]
    assert waits == [service.GAP_SECONDS] and service.GAP_SECONDS >= 2


@pytest.mark.asyncio
async def test_nothing_is_sent_without_the_right_to_write(world):
    world.text.rights = discord.Permissions(view_channel=True)
    await start(world)
    assert world.text.calls == []


def test_the_bar_moves_and_streams_have_none():
    assert service.progress(0, 200_000, False, "en").startswith("`0:00` 🔘")
    assert service.progress(200_000, 200_000, False, "en").endswith("🔘 `3:20`")
    assert service.progress(5, 9_223_372_036_854_775_807, True, "en") == "🔴 Live"


@pytest.mark.asyncio
async def test_buttons_run_the_commands_with_their_rights(world, monkeypatch):
    from src.views import player_view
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
        await player_view.press(world.bot, inter, name)
    world.player.paused, world.player.volume = True, 195
    await player_view.press(world.bot, inter, "pause")
    await player_view.press(world.bot, inter, "louder")
    assert called == [("pause",), ("skip",), ("stop",), ("volume", 90), ("queue",), ("resume",), ("volume", 200)]
    cogs["PrefixEvents"].lyrics.assert_awaited_once_with(inter, private=True)
    await player_view.press(world.bot, inter, "heart")
    assert await world.bot.favorites.count(7) == 1
    assert inter.response.send_message.await_args.kwargs["ephemeral"] is True
    assert player_view.PlayerControls(world.bot, "de").is_persistent()
