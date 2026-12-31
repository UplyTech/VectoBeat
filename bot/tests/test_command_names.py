"""Names of the slash commands in every language: right for Discord, and the same everywhere the bot says them."""

import json
from types import SimpleNamespace
from unittest.mock import AsyncMock

import discord
import pytest
from discord import app_commands
from discord.ext import commands

import src.main as main
from src.utils import command_names, i18n
from src.utils.prefix import OWN_COMMANDS, PREFIX_COMMANDS, chat_names, find_command, might_be_command, similar_command

DRAFTS = i18n.WEBSITE_LIST.parents[1] / "drafts"
FILES = [*i18n.LOCALES_DIR.glob("*.json"), *DRAFTS.glob("*.json")]
SMALL = {"play": ("query",), "skip": (), "playlist": (), "playlist save": ("name", "include_current"), "playlist list": ()}


@pytest.fixture(autouse=True)
def _clean():
    yield
    command_names.numbers.clear()
    i18n.use_names(True)


async def load(bot):
    for path in (i18n.SOURCE_DIR / "commands").glob("*_*.py"):
        if path.stem != "__init__":
            await bot.load_extension(f"src.commands.{path.stem}")


@pytest.mark.parametrize("file", FILES, ids=lambda path: f"{path.parent.name}/{path.stem}")
def test_every_name_in_every_file_is_allowed_and_there_once(file):
    texts = json.loads(file.read_text("utf-8"))
    assert i18n.name_problems(texts) == []
    keys = i18n.collect_keys()
    # The drafts also hold texts of the website, whose own test looks after them.
    mine = [text for text in texts if file.parent != DRAFTS or text[0] in "/!" or text.endswith(":") and " " not in text]
    assert [text for text in mine if text != i18n.NAME_KEY and text not in keys] == []
    assert [found for key, value in texts.items() if value and keys.get(key) == i18n.COMMAND_TEXT for found in i18n.text_problems(key, value, keys[key])] == []


@pytest.mark.asyncio
async def test_the_source_files_name_the_same_commands_as_the_running_bot():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    await load(bot)
    running = {entry.qualified_name: tuple(option.name for option in getattr(entry, "parameters", ())) for entry in bot.tree.walk_commands()}
    assert dict(command_names.from_source()) == running
    await bot.close()


@pytest.mark.parametrize("name, fine", [
    ("überspringen", True), ("sıra", True), ("再生", True), ("a_b-c1", True), ("x" * 32, True),
    ("x" * 33, False), ("", False), ("Spielen", False), ("zwei worte", False), ("lied!", False), ("ä.b", False),
])
def test_what_discord_allows(name, fine):
    assert command_names.is_valid(name) is fine


def test_wrong_and_double_names_stay_english():
    texts = {"/play": "Spielen", "/skip": "playlist", "/playlist save": "sichern", "/playlist list": "sichern", "query:": "lied"}
    names, wrong = command_names.table(texts.get, SMALL)
    assert names == {"query:": "lied"}
    assert set(wrong) == {"/play", "/skip", "/playlist save", "/playlist list"}


def test_a_sentence_names_the_command_in_the_language():
    assert i18n.t("Add more with `/play`.", "de") == "Mit `/spielen` legst du neue nach."
    assert i18n.t("Add more with `/play`.", "en") == "Add more with `/play`."
    command_names.numbers.update(play=5, playlist=6)
    assert i18n.t("Add more with `/play`.", "de") == "Mit </spielen:5> legst du neue nach."
    assert i18n.t("Add more with `/play`.", "en") == "Add more with </play:5>."
    names = i18n.names_of("de")
    assert command_names.write("`/playlist load` `/playlist` `/privacy games allow:False` `/nothing`", names) == "</playlist laden:6> `/playlist` `/datenschutz spiele erlauben:False` `/nothing`"
    assert command_names.write_plain("Nummer, siehe /success status", names) == "Nummer, siehe /entwickler status"
    assert command_names.write_plain("https://a.test/play und an/play", names) == "https://a.test/play und an/play"


def test_chat_messages_understand_both_names():
    assert find_command("überspringen", "de") == find_command("skip", "de") == ("skip", "")
    assert find_command("Spielen Queen", "de") == ("play", "Queen")
    assert find_command("playlist speichern Party", "de") == find_command("playlist save Party", "de") == ("playlist save", "Party")
    assert find_command("spielen Queen", "en") == ("play", "Queen"), "people write what they know from Discord"
    assert find_command("suchen Queen", "de") == ("search", "Queen")
    assert might_be_command("?warteschlange", "!", 1) and not might_be_command("nur ein Satz", "!", 1)
    assert similar_command("spilen", "de") == "spielen" and similar_command("ply", "de") == "play"
    assert chat_names("queue", "de") == ("warteschlange", "queue", "q") and chat_names("queue", "en") == ("queue", "q")


def test_no_translated_chat_name_takes_the_place_of_another_command():
    for path in FILES:
        texts = json.loads(path.read_text("utf-8"))
        names, _wrong = command_names.table(texts.get, command_names.from_source())
        english = {name: command for command, others in PREFIX_COMMANDS.items() for name in (command, *others)}
        for command in PREFIX_COMMANDS:
            own = texts.get(f"!{command}") if command in OWN_COMMANDS else names.get(f"/{command}")
            assert english.get(own, command) == command, (path.stem, own)


@pytest.mark.asyncio
async def test_refused_names_do_not_keep_the_commands_away(monkeypatch):
    """Discord says no: the same commands go there once more with English names."""
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    await load(bot)
    await bot.tree.set_translator(i18n.CommandTranslator())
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
    translator = i18n.CommandTranslator()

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
    assert command_names.key_of(app_commands.TranslationContextLocation.command_name, entry) is None
