"""Every text a user sees has to exist in every language, and a bad translation must never break the bot."""

import ast
import json
import re
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock

import discord
import pytest
from discord import app_commands
from discord.ext import commands

from src.commands.settings_commands import SettingsCommands
from src.services.profile_service import GuildProfileManager
from src.utils import command_names, i18n
from src.utils.i18n import language_for, guild_language, t, tn

SOURCES = sorted(i18n.SOURCE_DIR.rglob("*.py"))


@pytest.fixture
def catalogues(monkeypatch):
    """Replace the language files for one test."""
    fake = {"de": {"Hi {name}": "Hallo {name}"}, "es": {"Hi {name}": ""}, "xx": {}}
    monkeypatch.setattr(i18n, "_catalogues", fake)
    monkeypatch.setattr(i18n, "_online", {"de", "es", "xx"})
    monkeypatch.setattr(i18n, "_reported", set())
    return fake


def _interaction(server="auto", locale="en-US", guild_locale="en-US"):
    profiles = GuildProfileManager()
    profiles.get(1).language = server
    guild = SimpleNamespace(id=1, preferred_locale=guild_locale)
    return SimpleNamespace(
        client=SimpleNamespace(profile_manager=profiles), guild=guild, locale=locale, guild_locale=guild_locale
    )


# ------------------------------------------------------------------ language files
@pytest.mark.parametrize("language", [path.stem for path in i18n.LOCALES_DIR.glob("*.json")])
def test_language_file_is_complete(language):
    """No unused text, the same placeholders, and names and texts of commands as Discord allows them.

    A language that everybody can choose also has every text.
    """
    assert i18n.problems(language, complete=language == i18n.COMPLETE) == []


def test_english_command_texts_fit_into_discord():
    too_long = [key for key, command in i18n.collect_keys().items() if command and len(key) > i18n.MAX_COMMAND_TEXT]
    assert too_long == []


def test_every_placeholder_is_filled_in():
    """``t`` gets a value for each placeholder of its text."""
    for path in SOURCES:
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            if not (isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in ("t", "tn")):
                continue
            given = {keyword.arg for keyword in node.keywords} | ({"count"} if node.func.id == "tn" else set())
            if None in given:  # **values
                continue
            for argument in node.args[: 2 if node.func.id == "tn" else 1]:
                assert not isinstance(argument, ast.JoinedStr), f"{path.name}:{node.lineno} f-string in t()"
                for text in i18n._literals(argument):
                    assert i18n.placeholders(text) <= given, f"{path.name}:{node.lineno} {text!r}"


# Names and units that are the same in every language.
NEUTRAL = {"Bot", "CPU", "Discord", "Free", "Lavalink", "MB", "Python", "RAM", "SSL", "Shard", "Shards", "System", "Widget",
           "VectoBeat", "discord", "min", "ms", "py"}
SENDERS = {"add_field", "append", "edit", "Embed", "error", "primary", "Select", "SelectOption", "send", "send_message",
           "set_author", "set_footer", "success", "warning", "Button", "button"}


def _visible(node):
    """Return the literal parts of a text, without what goes through ``t``."""
    if isinstance(node, ast.Constant):
        return [node.value] if isinstance(node.value, str) else []
    if isinstance(node, ast.JoinedStr):
        return [text for part in node.values for text in _visible(part)]
    if isinstance(node, ast.FormattedValue):
        return _visible(node.value)
    if isinstance(node, ast.BinOp):
        return _visible(node.left) + _visible(node.right)
    if isinstance(node, ast.IfExp):
        return _visible(node.body) + _visible(node.orelse)
    if isinstance(node, ast.BoolOp):
        return [text for part in node.values for text in _visible(part)]
    return []


def test_no_text_is_hard_coded():
    found = []
    for path in SOURCES:
        if path.parent.name not in ("commands", "events", "utils") or path.name == "i18n.py":
            continue
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            parts = []
            if isinstance(node, ast.Call) and getattr(node.func, "attr", None) in SENDERS:
                # Loggers share the names ``error`` and ``warning``.
                if "logger" in ast.unparse(node.func) or ast.unparse(node.func).startswith("log."):
                    continue
                parts = [*node.args, *(kw.value for kw in node.keywords if kw.arg not in ("url", "icon_url", "emoji", "view"))]
            elif isinstance(node, ast.Assign) and getattr(node.targets[0], "attr", None) in ("title", "description", "label"):
                parts = [node.value]
            for text in (text for part in parts for text in _visible(part)):
                words = set(re.findall(r"[A-Za-zÄÖÜäöüß]{2,}", re.sub(r"https?://\S+|<[@t]:?", "", text)))
                if words - NEUTRAL:
                    found.append(f"{path.name}:{node.lineno} {text!r}")
    assert found == []


# ------------------------------------------------------------------ lookup
def test_translation_and_fallback(catalogues):
    assert t("Hi {name}", "de", name="Tim") == "Hallo Tim"
    assert t("Hi {name}", "es", name="Tim") == "Hi Tim"  # empty
    assert t("Hi {name}", "xx", name="Tim") == "Hi Tim"  # missing
    assert t("Hi {name}", "fr", name="Tim") == "Hi Tim"  # unknown language
    assert t("Hi {name}", None, name="Tim") == "Hi Tim"


def test_values_are_not_formatted_again(catalogues):
    assert t("Hi {name}", "de", name="{name} {0}") == "Hallo {name} {0}"


@pytest.mark.parametrize("broken", ["Hallo {nme}", "Hallo {", "Hallo {0}", "Hallo {name.x}", "Hallo {name:d}"])
def test_broken_translation_falls_back_and_is_logged_once(catalogues, caplog, broken):
    catalogues["de"]["Hi {name}"] = broken
    assert t("Hi {name}", "de", name="Tim") == "Hi Tim"
    assert t("Hi {name}", "de", name="Tim") == "Hi Tim"
    assert len(caplog.records) == 1


def test_plural():
    assert [tn("{count} song", "{count} songs", number, "de") for number in (0, 1, 2)] == ["0 Lieder", "1 Lied", "2 Lieder"]


def test_locale_finds_its_language(catalogues):
    assert i18n.match_language(discord.Locale.german) == "de"
    assert i18n.match_language(discord.Locale.spain_spanish) == "es"
    assert i18n.match_language(discord.Locale.british_english) == "en"
    assert i18n.match_language(discord.Locale.french) is None
    assert i18n.match_language("auto") is None


# ------------------------------------------------------------------ which language
def test_server_setting_comes_first():
    inter = _interaction(server="de")
    assert language_for(inter) == language_for(inter, public=True) == guild_language(inter.client, inter.guild) == "de"
    assert language_for(_interaction(server="en", locale="de", guild_locale="de")) == "en"


def test_private_answers_follow_the_user_and_public_ones_the_server():
    inter = _interaction(locale="de", guild_locale="en-US")
    assert language_for(inter) == "de"
    assert language_for(inter, public=True) == "en"
    assert guild_language(inter.client, _interaction(guild_locale="de").guild) == "de"


def test_english_is_the_last_resort():
    inter = _interaction(locale="fr", guild_locale="ja")
    assert language_for(inter) == language_for(inter, public=True) == guild_language(inter.client, inter.guild) == "en"
    assert guild_language(SimpleNamespace(), None) == "en"


# ------------------------------------------------------------------ slash commands
@pytest.mark.asyncio
async def test_commands_reach_discord_in_german():
    bot = commands.Bot(command_prefix="!", intents=discord.Intents.none())
    for path in (i18n.SOURCE_DIR / "commands").glob("*_*.py"):
        if path.stem != "__init__":
            await bot.load_extension(f"src.commands.{path.stem}")
    translator = i18n.CommandTranslator()
    seen = []

    def check(entry):
        if "description" in entry and entry["description"] != "…":
            assert len(entry["description"]) <= 100
            assert len(entry["description_localizations"]["de"]) <= 100
            assert command_names.is_valid(entry["name_localizations"]["de"]), entry["name"]
            assert set(entry["name_localizations"]) == {"de"}, "only languages that are online"
            assert "en-US" not in entry["description_localizations"]
            seen.append(entry["name"])
        said = [option.get("name_localizations", {}).get("de", option["name"]) for option in entry.get("options", [])]
        assert len(said) == len(set(said)), entry["name"]
        for child in [*entry.get("options", []), *entry.get("choices", [])]:
            check(child)

    for command in bot.tree.get_commands():
        check(await command.get_translated_payload(bot.tree, translator))
    assert {"play", "settings", "language", "query"} <= set(seen)
    await bot.close()


@pytest.mark.asyncio
async def test_too_long_command_text_is_not_sent(catalogues):
    """Discord would reject the whole sync."""
    catalogues["de"]["Play"] = "x" * 101
    context = app_commands.TranslationContext(app_commands.TranslationContextLocation.command_description, MagicMock())
    translator = i18n.CommandTranslator()
    assert await translator.translate(app_commands.locale_str("Play"), discord.Locale.german, context) is None


@pytest.mark.asyncio
async def test_language_command_stores_the_choice(tmp_path):
    inter = _interaction()
    inter.client.profile_manager.path = tmp_path / "profiles.json"
    inter.user = MagicMock(spec=discord.Member)
    inter.user.guild_permissions = discord.Permissions(manage_guild=True)
    inter.response = SimpleNamespace(send_message=AsyncMock())
    cog = SettingsCommands(inter.client)
    german = next(choice for choice in cog.language._params["language"].choices if choice.name == "Deutsch")

    await cog.language.callback(cog, inter, german)

    embed = inter.response.send_message.await_args.kwargs["view"].embed
    assert embed.description == "Auf diesem Server spreche ich jetzt Deutsch."
    restarted = GuildProfileManager(path=inter.client.profile_manager.path)
    await restarted.start()
    assert restarted.get(1).language == "de"


# ------------------------------------------------------------------ tools for translators
def test_template_keeps_existing_translations(monkeypatch, tmp_path):
    monkeypatch.setattr(i18n, "LOCALES_DIR", Path(tmp_path))
    (tmp_path / "fr.json").write_text(json.dumps({"Queue": "File d'attente"}), "utf-8")
    assert i18n.main(["template", "fr"]) == 0
    texts = json.loads((tmp_path / "fr.json").read_text("utf-8"))
    assert set(texts) == {i18n.NAME_KEY, *i18n.collect_keys()}
    assert {key: value for key, value in texts.items() if value} == {"Queue": "File d'attente"}


def test_check_reports_problems(catalogues, capsys):
    catalogues["de"]["Page {page} of {pages}"] = "Seite {page}"
    assert i18n.main(["check"]) == 1
    output = capsys.readouterr().out
    assert "missing: Queue" in output
    assert "placeholders differ: Page {page} of {pages}" in output
    assert "no longer used: Hi {name}" in output
