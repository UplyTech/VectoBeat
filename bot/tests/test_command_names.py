"""Names of the slash commands in every language: right for Discord, and the same everywhere the bot says them."""

import json

import discord
import pytest
from discord.ext import commands

from src.utils import (
    command_names, i18n, translation_keys, translation_checks, language_files, command_links, command_source,
)
from src.utils.prefix import chat_names, find_command, might_be_command, similar_command
from src.utils.prefix_names import OWN_COMMANDS, PREFIX_COMMANDS
from tests.command_names_kit import _clean, load

DRAFTS = translation_checks.WEBSITE_LIST.parents[1] / "drafts"
FILES = [*language_files.LOCALES_DIR.glob("*.json"), *DRAFTS.glob("*.json")]
SMALL = {"play": ("query",), "skip": (), "playlist": (), "playlist save": ("name", "include_current"), "playlist list": ()}

@pytest.mark.parametrize("file", FILES, ids=lambda path: f"{path.parent.name}/{path.stem}")
def test_every_name_in_every_file_is_allowed_and_there_once(file):
    texts = json.loads(file.read_text("utf-8"))
    assert translation_checks.name_problems(texts) == []
    keys = translation_keys.collect_keys()
    # The drafts also hold texts of the website, whose own test looks after them.
    mine = [text for text in texts if file.parent != DRAFTS or text[0] in "/!" or text.endswith(":") and " " not in text]
    assert [text for text in mine if text != language_files.NAME_KEY and text not in keys] == []
    assert [found for key, value in texts.items() if value and keys.get(key) == translation_keys.COMMAND_TEXT for found in translation_checks.text_problems(key, value, keys[key])] == []


@pytest.mark.asyncio
async def test_the_source_files_name_the_same_commands_as_the_running_bot():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none(), help_command=None)
    await load(bot)
    running = {entry.qualified_name: tuple(option.name for option in getattr(entry, "parameters", ())) for entry in bot.tree.walk_commands()}
    assert dict(command_source.from_source()) == running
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
    assert command_links.write("`/playlist load` `/playlist` `/privacy games allow:False` `/nothing`", names) == "</playlist laden:6> `/playlist` `/datenschutz spiele erlauben:False` `/nothing`"
    assert command_links.write_plain("Nummer, siehe /success status", names) == "Nummer, siehe /entwickler status"
    assert command_links.write_plain("https://a.test/play und an/play", names) == "https://a.test/play und an/play"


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
        names, _wrong = command_names.table(texts.get, command_source.from_source())
        english = {name: command for command, others in PREFIX_COMMANDS.items() for name in (command, *others)}
        for command in PREFIX_COMMANDS:
            own = texts.get(f"!{command}") if command in OWN_COMMANDS else names.get(f"/{command}")
            assert english.get(own, command) == command, (path.stem, own)
