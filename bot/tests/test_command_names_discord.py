"""Names of commands as Discord takes them."""

from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest
from discord import app_commands
from discord.ext import commands

import src.main as main
from src.utils import i18n, command_translator, command_links
from tests.command_names_kit import _clean, load


@pytest.mark.asyncio
async def test_refused_names_do_not_keep_the_commands_away(monkeypatch):
    """Discord says no: the same commands go there once more with English names."""
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    await load(bot)
    await bot.tree.set_translator(command_translator.CommandTranslator())
    sent = []

    async def upsert(_id, payload):
        play = next(entry for entry in payload if entry["name"] == "play")
        sent.append(play["name_localizations"])
        if play["name_localizations"]:
            raise discord.HTTPException(SimpleNamespace(status=400, reason="Bad Request"), {"code": 50035, "message": "Invalid Form Body"})
        return []

    monkeypatch.setattr(bot.tree._http, "bulk_upsert_global_commands", upsert)
    monkeypatch.setattr(type(bot), "application_id", property(lambda _self: 1))
    bot.logger, bot._entrypoint_payloads, bot._commands_sent = None, [], None
    bot.bot_list = SimpleNamespace(sync_commands=AsyncMock())
    for name in ("_commands_mark", "_send_commands", "_sync_application_commands", "texts_changed"):
        setattr(bot, name, getattr(main.VectoBeat, name).__get__(bot))
    await bot._sync_application_commands()
    assert sent == [{"de": "spielen"}, {}]
    assert i18n.t("Add more with `/play`.", "de") == "Mit `/play` legst du neue nach.", "nobody is told a name that does not exist"
    await bot.texts_changed()
    assert len(sent) == 2, "nothing new, so Discord is left alone"
    await bot.close()


@pytest.mark.asyncio
async def test_a_long_command_stays_within_the_limit_of_discord():
    """8000 characters for one command, counted with the longest translation of each text."""
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    await load(bot)
    translator = command_translator.CommandTranslator()

    def size(entry):
        own = sum(max([len(entry.get(part) or ""), *map(len, (entry.get(f"{part}_localizations") or {}).values())]) for part in ("name", "description"))
        return own + len(str(entry.get("value", ""))) + sum(size(child) for child in [*entry.get("options", []), *entry.get("choices", [])])

    for command in bot.tree.get_commands():
        assert size(await command.get_translated_payload(bot.tree, translator)) <= 8000, command.name
    await bot.close()


def test_a_context_menu_is_translated_by_its_text():
    async def menu(_inter: discord.Interaction, _message: discord.Message) -> None:
        """Nothing."""

    entry = app_commands.ContextMenu(name="Add to queue", callback=menu)
    assert command_links.key_of(app_commands.TranslationContextLocation.command_name, entry) is None
