"""Chat messages run the same commands as the slash commands."""

import logging
from unittest.mock import AsyncMock, MagicMock

import pytest
from tests.prefix_commands_kit import BOT_ID, DJ_ROLE, chat

from src.utils.prefix_names import PREFIX_COMMANDS


# ------------------------------------------------------------------ the commands
@pytest.mark.asyncio
async def test_every_command_leads_to_a_slash_command_or_its_own(chat):
    from src.utils.prefix_names import OWN_COMMANDS
    from src.utils.prefix import slash_command
    for name in PREFIX_COMMANDS:
        assert (slash_command(chat.bot.tree, name) is None) == (name in OWN_COMMANDS), name


@pytest.mark.asyncio
async def test_play_searches_for_everything_behind_the_command(chat):
    answers = await chat.write("!p Queen  live")
    chat.bot.lavalink.get_tracks.assert_awaited_once_with("ytsearch:Queen  live")
    assert "One" in chat.text(answers)
    assert chat.player.queue[-1].title == "One" and chat.player.queue[-1].requester == 7


@pytest.mark.asyncio
async def test_link_without_preview(chat):
    await chat.write("!play <https://music.test/One>")
    chat.bot.lavalink.get_tracks.assert_awaited_once_with("https://music.test/One")


@pytest.mark.asyncio
async def test_plan_limits_apply(chat):
    chat.configure(queueLimit=2)
    assert "The queue is full" in chat.text(await chat.write("!play Queen"))
    assert len(chat.player.queue) == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("content, check", [
    ("!volume 40", lambda player: player.volume == 40),
    ("!vol 40%", lambda player: player.volume == 40),
    ("!pause", lambda player: player.paused),
    ("!stop", lambda player: player.stop.await_count == 1 and not player.queue),
    ("!seek 1:30", lambda player: player.seek.await_args.args == (90_000,)),
    ("!replay", lambda player: player.seek.await_args.args == (0,)),
    ("!remove 1", lambda player: [entry.title for entry in player.queue] == ["Later"]),
    ("!move 2 1", lambda player: [entry.title for entry in player.queue] == ["Later", "Next"]),
    ("!clear", lambda player: not player.queue),
    ("!loop queue", lambda player: player.loop == 2),
    ("!loop track", lambda player: player.loop == 1),
    (f"<@{BOT_ID}> volume 40", lambda player: player.volume == 40),
])
async def test_commands_reach_the_player(chat, content, check):
    answers = await chat.write(content)
    assert check(chat.player) and len(answers) == 1


@pytest.mark.asyncio
@pytest.mark.parametrize("content", ["!volume 300", "!volume loud", "!remove", "!move 1", "!loop sometimes", "!play", "!seek"])
async def test_wrong_input_shows_how_it_works(chat, content):
    answers = await chat.write(content)
    assert f"{content.split()[0]} <" in chat.text(answers)
    assert chat.player.volume == 100 and len(chat.player.queue) == 2 and chat.player.loop == 0


@pytest.mark.asyncio
async def test_volume_alone_shows_the_volume(chat):
    assert "`100%`" in chat.text(await chat.write("!volume"))


@pytest.mark.asyncio
async def test_dj_roles_apply(chat):
    await chat.bot.dj_permissions.add_role(1, DJ_ROLE)
    assert "You need a DJ role" in chat.text(await chat.write("!skip"))
    chat.player.skip.assert_not_awaited()
    await chat.write("!skip", roles=[DJ_ROLE])
    chat.player.skip.assert_awaited_once()


@pytest.mark.asyncio
async def test_playlists(chat):
    service = chat.bot.playlist_service = MagicMock()
    service.list_playlists = AsyncMock(return_value=["mix"])
    service.save_playlist = AsyncMock(return_value=3)
    assert "Manage Server" in chat.text(await chat.write("!playlist save my mix"))
    assert "Starter plan" in chat.text(await chat.write("!playlist save my mix", admin=True))
    chat.configure("starter")
    await chat.write("!playlist save my mix", admin=True)
    assert service.save_playlist.await_args.args[1] == "my mix"
    assert "mix" in chat.text(await chat.write("!playlist list"))
    assert "!playlist load" in chat.text(await chat.write("!playlist"))


@pytest.mark.asyncio
async def test_names_of_playlists_stay_out_of_the_log(chat, caplog):
    chat.configure("starter")
    chat.bot.playlist_service = MagicMock(
        list_playlists=AsyncMock(return_value=[]), save_playlist=AsyncMock(return_value=3),
        load_playlist=AsyncMock(return_value=([], {})),
    )
    with caplog.at_level(logging.DEBUG):
        await chat.write("!playlist save secret", admin=True)
        await chat.write("!playlist load secret", admin=True)
        await chat.write("!play secret")
        await chat.write("!skpi secret")
    assert "secret" not in caplog.text
