"""Commands as a chat message: they run the slash commands, and everything else in the channel is left alone."""

from unittest.mock import AsyncMock

import pytest

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.server_settings_service import ServerSettingsService
from src.utils.prefix import after_prefix, find_command, similar_command
from src.utils.prefix_names import PREFIX_COMMANDS
from tests.prefix_commands_kit import BOT_ID, chat


# ------------------------------------------------------------------ reading a message
def test_every_name_belongs_to_one_command():
    names = [name for command, others in PREFIX_COMMANDS.items() for name in (command, *others)]
    assert len(names) == len(set(names))


@pytest.mark.parametrize("content, prefix, expected", [
    ("!play Queen", "!", "play Queen"),
    ("play Queen", "!", None),
    ("! play is over", "!", None),  # ordinary text
    ("vb play Queen", "vb", "play Queen"),
    ("Vb play", "vb", "play"),
    (f"<@{BOT_ID}> play", "!", "play"),
    (f"<@!{BOT_ID}>play", "!", "play"),
    (f"hello <@{BOT_ID}> play", "!", None),
])
def test_prefix_and_mention(content, prefix, expected):
    assert after_prefix(content, prefix, BOT_ID) == expected


@pytest.mark.parametrize("text, expected", [
    ("p Queen live", ("play", "Queen live")), ("NEXT", ("skip", "")), ("vs", ("voteskip", "")), ("v 50", ("volume", "50")),
    ("timeshift 1:30", ("seek", "1:30")), ("playlist Save my  mix", ("playlist save", "my  mix")),
    ("playlist", ("playlist", "")), ("playlist rename x", ("playlist", "rename x")), ("ban Tim", (None, "Tim")), ("", (None, "")),
])
def test_find_command(text, expected):
    assert find_command(text) == expected


@pytest.mark.parametrize("word, expected", [
    ("plya", "play"), ("skpi", "skip"), ("pley", "play"), ("quue", "queue"), ("volumee", "volume"),
    ("ban", None), ("x", None), ("o", None), ("player", None), ("hello", None),
])
def test_only_one_typo_counts(word, expected):
    assert similar_command(word) == expected


# ------------------------------------------------------------------ who gets an answer
@pytest.mark.asyncio
@pytest.mark.parametrize("content", ["hello", "", "what a play", "! stop that", "!ban Tim", "!", f"<@{BOT_ID}>", "?skip"])
async def test_other_messages_are_ignored(chat, content):
    assert await chat.write(content) == []
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_ordinary_chat_does_not_even_read_the_settings(chat):
    for content in ("hello", "playing now", "we all play guitar", "https://music.test/play"):
        await chat.write(content)
    chat.bot.server_settings.get_settings.assert_not_awaited()


@pytest.mark.asyncio
async def test_bots_webhooks_and_direct_messages_are_ignored(chat):
    await chat.write("!skip", bot=True)
    await chat.write("!skip", webhook_id=3)
    chat.guild = None
    await chat.write("!skip")
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_without_the_intent_nothing_is_read(chat):
    chat.bot._connection._intents.message_content = False
    assert await chat.write("!skip") == await chat.write(f"<@{BOT_ID}> skip") == []


@pytest.mark.asyncio
async def test_a_server_can_switch_it_off(chat):
    chat.configure(prefixEnabled=False)
    assert await chat.write("!skip") == await chat.write(f"<@{BOT_ID}> skip") == []
    chat.player.skip.assert_not_awaited()


@pytest.mark.asyncio
async def test_typos_get_a_hint_only_while_music_is_on(chat):
    assert "`!skip`" in chat.text(await chat.write("!skpi"))
    chat.player.skip.assert_not_awaited()
    chat.player = None
    assert await chat.write("!skpi") == []


# ------------------------------------------------------------------ own prefix
@pytest.mark.asyncio
async def test_own_prefix_comes_with_a_plan(chat):
    chat.configure("starter", customPrefix="vb")
    await chat.write("!skip")
    chat.player.skip.assert_not_awaited()
    await chat.write("vb skip")
    chat.player.skip.assert_awaited_once()
    chat.configure("free", customPrefix="vb")  # the plan has ended
    await chat.write("vb skip")
    chat.player.skip.assert_awaited_once()
    await chat.write("!skip")
    assert chat.player.skip.await_count == 2


@pytest.mark.asyncio
@pytest.mark.parametrize("tier, stored, enabled, expected", [
    ("free", "?", True, "!"), ("starter", "?", True, "?"), ("pro", " ", True, "!"), ("pro", None, True, "!"),
    ("starter", "?", None, "?"), ("starter", "?", False, None),
])
async def test_prefix_of_a_server(tier, stored, enabled, expected):
    service = ServerSettingsService(ControlPanelAPIConfig(enabled=True, base_url="https://vectobeat.test", api_key="k"))
    state = service._state_from_payload({"tier": tier, "settings": {"customPrefix": stored, "prefixEnabled": enabled}})
    service.get_settings = AsyncMock(return_value=state)
    assert await service.command_prefix(1) == expected


@pytest.mark.asyncio
async def test_unreachable_settings_keep_the_last_prefix(chat):
    chat.configure("starter", customPrefix="?")
    await chat.write("?skip")
    chat.bot.server_settings.get_settings = AsyncMock(side_effect=TimeoutError)
    await chat.write("?skip")
    assert chat.player.skip.await_count == 2
