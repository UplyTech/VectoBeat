"""An error nobody expected is logged and told privately."""

from types import SimpleNamespace
from unittest.mock import MagicMock

import discord
import pytest
import pytest_asyncio
from discord import app_commands
from discord.ext import commands
from tests.commands_kit import _interaction

from src.utils import i18n
from src.utils.exceptions import UserFacingError
from src.utils.permissions import MEMBER_PERMISSION_LABELS, PERMISSION_LABELS, permission_label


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
    assert answer["view"].embed.description == i18n.t("Something went wrong on my side. Please try again later.", "de")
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
    assert inter.response.send_message.await_args.kwargs["view"].text == "Nothing is playing right now."

    inter = _interaction(tree_bot, locale="de")
    await tree_bot.tree.on_error(inter, app_commands.MissingPermissions(["manage_guild"]))
    assert "`Server verwalten`" in inter.response.send_message.await_args.kwargs["view"].embed.description
    tree_bot.logger.error.assert_not_called()


@pytest.mark.asyncio
@pytest.mark.parametrize("locale", ["en-US", "de"])
@pytest.mark.parametrize("permission", [*PERMISSION_LABELS, *MEMBER_PERMISSION_LABELS])
async def test_failed_permission_check_names_the_permission(tree_bot, permission, locale):
    inter = _interaction(tree_bot, locale=locale)
    await tree_bot.tree.on_error(inter, app_commands.MissingPermissions([permission]))
    description = inter.response.send_message.await_args.kwargs["view"].embed.description
    assert f"`{permission_label(permission, locale)}`" in description
    assert description.startswith("Dafür brauchst du" if locale == "de" else "You need this permission")


@pytest.mark.asyncio
async def test_failed_error_reply_does_not_raise(tree_bot):
    inter = _interaction(tree_bot)
    inter.response.send_message.side_effect = RuntimeError("interaction expired")
    await tree_bot.tree.on_error(inter, _invoke_error(ValueError()))


@pytest.mark.asyncio
async def test_error_handler_is_removed_with_its_cog(tree_bot):
    await tree_bot.unload_extension("src.events.error_events")
    assert tree_bot.tree.on_error == app_commands.CommandTree.on_error.__get__(tree_bot.tree)
