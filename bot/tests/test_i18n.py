"""Every text a user sees has to exist in every language, and a bad translation must never break the bot."""

import ast
import re
from types import SimpleNamespace

import discord
import pytest

from src.utils import i18n, language_files, translation_checks, translation_keys
from src.utils.i18n import language_for, guild_language, t, tn
from tests.i18n_kit import _interaction, catalogues

SOURCES = sorted(language_files.SOURCE_DIR.rglob("*.py"))

# ------------------------------------------------------------------ language files
@pytest.mark.parametrize("language", [path.stem for path in language_files.LOCALES_DIR.glob("*.json")])
def test_language_file_is_complete(language):
    """No unused text, the same placeholders, and names and texts of commands as Discord allows them.

    A language that everybody can choose also has every text.
    """
    assert translation_checks.problems(language, complete=language == language_files.COMPLETE) == []


def test_english_command_texts_fit_into_discord():
    too_long = [key for key, command in translation_keys.collect_keys().items() if command and len(key) > translation_checks.MAX_COMMAND_TEXT]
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
                for text in translation_keys._literals(argument):
                    assert language_files.placeholders(text) <= given, f"{path.name}:{node.lineno} {text!r}"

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
        if path.relative_to(language_files.SOURCE_DIR).parts[0] not in ("commands", "events", "utils") or path.name.startswith("translation_"):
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
