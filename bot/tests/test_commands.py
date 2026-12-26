"""Slash commands that used to crash, jump to the wrong place or carry on after an error."""

import ast
import logging
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
import pytest_asyncio
from discord import app_commands
from discord.ext import commands

from src.commands.membership_commands import MembershipCommands
from src.commands.music_controls import MusicControls
from src.commands.profile_commands import ProfileCommands
from src.commands.queue_commands import QueueCommands
from src.services.profile_service import GuildProfileManager
from src.utils import i18n
from src.utils.exceptions import UserFacingError

REPLIES = {"send_message", "send", "_send_ephemeral", "fail", "finish"}


def _interaction(bot, locale="en-US"):
    """An interaction that, like Discord, accepts only one first answer."""
    user = MagicMock(spec=discord.Member, id=7, display_name="Tim", global_name="Tim")
    user.guild_permissions = discord.Permissions(manage_guild=True)
    guild = SimpleNamespace(id=1, name="Test", shard_id=0, preferred_locale="en-US")
    answered = []

    async def answer(*_args, **_kwargs):
        assert not answered, "answered twice"
        answered.append(True)

    response = SimpleNamespace(
        send_message=AsyncMock(side_effect=answer),
        defer=AsyncMock(side_effect=answer),
        is_done=lambda: bool(answered),
        type=None,
    )
    return SimpleNamespace(
        client=bot, guild=guild, user=user, locale=locale, guild_locale="en-US", channel=None, command=None,
        response=response, followup=SimpleNamespace(send=AsyncMock()),
        original_response=AsyncMock(), delete_original_response=AsyncMock(),
    )


def _player(**values):
    current = SimpleNamespace(title="Song", author="Artist", duration=200_000)
    return SimpleNamespace(is_playing=True, current=current, queue=[], seek=AsyncMock(), set_volume=AsyncMock(), **values)


def _bot(player=None, **services):
    return SimpleNamespace(
        lavalink=SimpleNamespace(player_manager=SimpleNamespace(get=lambda _guild: player), get_tracks=AsyncMock()),
        logger=logging.getLogger("test"),
        **services,
    )


# ------------------------------------------------------------------ /profile set-volume
@pytest.mark.asyncio
async def test_set_volume_is_stored_and_applied(tmp_path):
    player = _player()
    bot = _bot(player, profile_manager=GuildProfileManager(path=tmp_path / "profiles.json"))
    inter = _interaction(bot)
    cog = ProfileCommands(bot)

    await cog.set_volume.callback(cog, inter, 40)

    assert bot.profile_manager.get(1).default_volume == 40
    player.set_volume.assert_awaited_once_with(40)
    assert "`40%`" in [field.value for field in inter.response.send_message.await_args.kwargs["embed"].fields]


# ------------------------------------------------------------------ /timeshift
@pytest.mark.asyncio
async def test_timeshift_jumps_to_the_position():
    player = _player()
    bot = _bot(player)
    cog = MusicControls(bot)
    await cog.timeshift.callback(cog, _interaction(bot), "1:30")
    player.seek.assert_awaited_once_with(90_000)


@pytest.mark.asyncio
@pytest.mark.parametrize("position", ["3:20", "99:00", "abc", "90", "-1:30", "1:-30"])
async def test_timeshift_refuses_a_wrong_position(position):
    player = _player()
    bot = _bot(player)
    inter = _interaction(bot)
    cog = MusicControls(bot)
    await cog.timeshift.callback(cog, inter, position)
    player.seek.assert_not_awaited()
    inter.response.send_message.assert_awaited_once()


# ------------------------------------------------------------------ an error ends the command
@pytest.mark.asyncio
@pytest.mark.parametrize("result", [RuntimeError("offline"), None])
async def test_checkout_without_a_link_sends_no_order(monkeypatch, result):
    bot = _bot()
    inter = _interaction(bot)
    cog = MembershipCommands(bot)
    link = AsyncMock(side_effect=result) if result else AsyncMock(return_value=None)
    monkeypatch.setattr(cog, "_create_checkout_link", link)
    tier = app_commands.Choice(name="Pro", value="pro")
    cycle = app_commands.Choice(name="Monthly", value="monthly")

    await cog.checkout.callback(cog, inter, tier, cycle, "a@example.com")

    inter.followup.send.assert_awaited_once()
    assert "embed" not in inter.followup.send.await_args.kwargs


@pytest.mark.asyncio
@pytest.mark.parametrize("name, url", [(" ", "https://example.com/list"), ("x" * 65, "https://example.com/list"), ("mix", "no link")])
async def test_playlist_sync_stops_at_a_wrong_entry(monkeypatch, name, url):
    bot = _bot()
    inter = _interaction(bot)
    cog = QueueCommands(bot)
    monkeypatch.setattr(cog, "_playlist_sync_enabled", AsyncMock(return_value=True))
    monkeypatch.setattr(cog, "_playlist_plan_state", AsyncMock(side_effect=AssertionError("carried on")))
    await cog.playlist_sync.callback(cog, inter, name, url)
    inter.response.send_message.assert_awaited_once()


def _is_reply(node):
    return (
        isinstance(node, ast.Expr) and isinstance(node.value, ast.Await) and isinstance(node.value.value, ast.Call)
        and getattr(node.value.value.func, "attr", None) in REPLIES
    )


def test_every_command_ends_after_an_error_reply():
    """A branch that has answered must not fall through to the rest of the command."""
    found = []
    for path in sorted((i18n.SOURCE_DIR / "commands").glob("*.py")):
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            body = getattr(node, "body", None)
            if not isinstance(body, list):
                continue
            for entry in body[:-1]:  # nothing follows the last one
                branches = [entry.body] if isinstance(entry, ast.If) and not entry.orelse else []
                if isinstance(entry, ast.Try):
                    branches = [handler.body for handler in entry.handlers]
                for branch in branches:
                    if any(map(_is_reply, branch)) and not isinstance(branch[-1], (ast.Return, ast.Raise, ast.Continue)):
                        found.append(f"{path.name}:{branch[0].lineno}")
    assert found == []


# ------------------------------------------------------------------ unexpected errors
@pytest_asyncio.fixture
async def tree_bot():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none())
    bot.logger = MagicMock()
    await bot.load_extension("src.events.error_events")
    yield bot
    await bot.close()


def _invoke_error(error):
    command = MagicMock(spec=app_commands.Command)
    command.name = "play"
    return app_commands.CommandInvokeError(command, error)


@pytest.mark.asyncio
async def test_unexpected_error_is_logged_and_reported_privately(tree_bot):
    inter = _interaction(tree_bot, locale="de")
    try:
        raise ValueError("secret detail")
    except ValueError as exc:
        await tree_bot.tree.on_error(inter, _invoke_error(exc))

    inter.response.send_message.assert_awaited_once()
    answer = inter.response.send_message.await_args.kwargs
    assert answer["ephemeral"] is True
    assert answer["embed"].description == i18n.t("Something went wrong on my side. Please try again later.", "de")
    assert "secret detail" in str(tree_bot.logger.error.call_args)


@pytest.mark.asyncio
@pytest.mark.parametrize("loading, ephemeral, deleted", [(True, False, True), (True, True, False), (False, False, False)])
async def test_error_stays_private_after_a_public_defer(tree_bot, loading, ephemeral, deleted):
    """The first follow-up takes over the public "thinking" message, so that one has to go first."""
    inter = _interaction(tree_bot)
    await inter.response.defer()
    inter.response.type = discord.InteractionResponseType.deferred_channel_message
    flags = SimpleNamespace(loading=loading, ephemeral=ephemeral)
    inter.original_response.return_value = SimpleNamespace(flags=flags)

    await tree_bot.tree.on_error(inter, _invoke_error(ValueError()))

    assert inter.delete_original_response.await_count == deleted
    assert inter.followup.send.await_args.kwargs["ephemeral"] is True


@pytest.mark.asyncio
async def test_expected_errors_say_what_is_wrong(tree_bot):
    inter = _interaction(tree_bot)
    await tree_bot.tree.on_error(inter, _invoke_error(UserFacingError("Nothing is playing right now.")))
    assert inter.response.send_message.await_args.kwargs["embed"].description == "Nothing is playing right now."

    inter = _interaction(tree_bot, locale="de")
    await tree_bot.tree.on_error(inter, app_commands.MissingPermissions(["manage_guild"]))
    assert "`Server verwalten`" in inter.response.send_message.await_args.kwargs["embed"].description
    tree_bot.logger.error.assert_not_called()


@pytest.mark.asyncio
async def test_failed_error_reply_does_not_raise(tree_bot):
    inter = _interaction(tree_bot)
    inter.response.send_message.side_effect = RuntimeError("interaction expired")
    await tree_bot.tree.on_error(inter, _invoke_error(ValueError()))


@pytest.mark.asyncio
async def test_error_handler_is_removed_with_its_cog(tree_bot):
    await tree_bot.unload_extension("src.events.error_events")
    assert tree_bot.tree.on_error == app_commands.CommandTree.on_error.__get__(tree_bot.tree)
