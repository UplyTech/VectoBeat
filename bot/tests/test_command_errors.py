"""What people see when a command fails."""

import ast
from unittest.mock import AsyncMock

import pytest
from discord import app_commands
from tests.commands_kit import REPLIES, _bot, _interaction

from src.commands.membership_commands import MembershipCommands
from src.commands.queue_commands import QueueCommands
from src.utils import language_files


# ------------------------------------------------------------------ an error ends the command
@pytest.mark.asyncio
@pytest.mark.parametrize("result", [RuntimeError("offline"), None])
async def test_checkout_without_a_link_sends_no_order(monkeypatch, result):
    monkeypatch.setenv("PAYMENTS_ENABLED", "true")
    bot = _bot()
    inter = _interaction(bot)
    cog = MembershipCommands(bot)
    link = AsyncMock(side_effect=result) if result else AsyncMock(return_value=None)
    monkeypatch.setattr(cog, "_create_checkout_link", link)
    tier = app_commands.Choice(name="Pro", value="pro")
    cycle = app_commands.Choice(name="Monthly", value="monthly")

    await cog.checkout.callback(cog, inter, tier, cycle, "a@example.com")

    inter.followup.send.assert_awaited_once()
    assert inter.followup.send.await_args.kwargs["view"].embed is None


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
        and ast.unparse(node.value.value.func).rpartition(".")[2] in REPLIES
    )


def test_every_command_ends_after_an_error_reply():
    """A branch that has answered must not fall through to the rest of the command."""
    found = []
    for path in sorted((language_files.SOURCE_DIR / "commands").rglob("*.py")):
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
