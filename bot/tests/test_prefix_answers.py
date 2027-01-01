"""How the bot answers a chat message."""

import asyncio
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest

from src.utils import message_interaction
from tests.prefix_commands_kit import chat


# ------------------------------------------------------------------ answers
@pytest.mark.asyncio
async def test_answer_is_a_quiet_reply_in_the_language_of_the_server(chat):
    chat.bot.profile_manager.get(1).language = "de"
    answers = await chat.write("!help @everyone")
    assert "@everyone" in answers[0].content and "Befehl" in answers[0].content
    mentions = answers[0].parts["allowed_mentions"]
    assert mentions.everyone is mentions.users is mentions.roles is False
    assert answers[0].parts["reference"] is not None


@pytest.mark.asyncio
async def test_private_answers_delete_themselves(chat, monkeypatch):
    monkeypatch.setattr(message_interaction, "PRIVATE_ANSWER_SECONDS", 0.01)
    private, public = (await chat.write("!pause"))[0], (await chat.write("!play Queen"))[0]
    await asyncio.sleep(0.05)
    private.delete.assert_awaited_once()
    public.delete.assert_not_awaited()


@pytest.mark.asyncio
async def test_private_answers_with_buttons_stay_as_long_as_the_buttons(chat, monkeypatch):
    monkeypatch.setattr(message_interaction, "PRIVATE_ANSWER_SECONDS", 0.01)
    answer = (await chat.write("!queue"))[0]
    await asyncio.sleep(0.05)
    answer.delete.assert_not_awaited()
    answer.parts["view"].stop()
    await asyncio.sleep(0.01)
    answer.delete.assert_awaited_once()


@pytest.mark.asyncio
async def test_an_updated_private_answer_starts_its_time_again(chat, monkeypatch):
    monkeypatch.setattr(message_interaction, "PRIVATE_ANSWER_SECONDS", 0.05)
    sent = SimpleNamespace(edit=AsyncMock(), delete=AsyncMock())
    answer = message_interaction.FadingMessage(sent)
    await asyncio.sleep(0.03)
    await answer.edit(content="done")
    await asyncio.sleep(0.03)
    sent.delete.assert_not_awaited()
    await asyncio.sleep(0.04)
    sent.delete.assert_awaited_once()


@pytest.mark.asyncio
async def test_missing_rights_in_the_channel(chat):
    chat.rights = discord.Permissions(send_messages=True)
    answers = await chat.write("!skip")
    assert "Embed Links" in answers[0].content and answers[0].parts["view"].embed is None
    chat.rights = discord.Permissions.none()
    assert await chat.write("!skip") == []
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_errors_get_the_usual_message(chat):
    chat.player.skip.side_effect = RuntimeError("boom")
    assert "Something went wrong" in chat.text(await chat.write("!skip"))


@pytest.mark.asyncio
async def test_usage_is_counted_like_slash_commands(chat):
    chat.bot.dispatch = MagicMock()
    await chat.write("!s")
    name, inter, command = chat.bot.dispatch.call_args.args
    assert (name, inter.guild, command.qualified_name) == ("app_command_completion", chat.guild, "skip")
