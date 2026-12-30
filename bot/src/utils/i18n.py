"""Translations for every text a Discord user sees.

The English text in the code is the key. ``src/locales/<language>.json`` maps it
to the translation, so a new language only needs a new file (see docs/bot.md):

    python -m src.utils.i18n template fr   # write src/locales/fr.json with every key
    python -m src.utils.i18n check         # list what is missing in each language
    python -m src.utils.i18n sources       # write the list that the website shows on /translate
"""

from __future__ import annotations

import ast
import json
import logging
import sys
from pathlib import Path
from string import Formatter
from typing import Any, Dict, List, Optional, Set

import discord
from discord import app_commands
from discord.app_commands import TranslationContextLocation as Location

SOURCE_DIR = Path(__file__).resolve().parents[1]
LOCALES_DIR = SOURCE_DIR / "locales"
WEBSITE_LIST = SOURCE_DIR.parents[1] / "frontend" / "lib" / "i18n" / "texts" / "bot.json"
ENGLISH = "en"
# Stored for a server that has not chosen a language.
AUTOMATIC = "auto"
# Entry in each file with the name of the language, written in that language.
NAME_KEY = "@language"
# Discord rejects longer descriptions and choice names, and with them every command.
MAX_COMMAND_TEXT = 100

logger = logging.getLogger("VectoBeat.I18n")


def _load() -> Dict[str, Dict[str, str]]:
    """Read every language file. A file that cannot be read is skipped."""
    loaded: Dict[str, Dict[str, str]] = {}
    for path in sorted(LOCALES_DIR.glob("*.json")):
        try:
            loaded[path.stem] = dict(json.loads(path.read_text("utf-8")))
        except (OSError, TypeError, ValueError) as exc:
            logger.error("Language file %s cannot be read: %s", path.name, exc)
    return loaded


_catalogues = _load()
# Accepted on the website, see src/services/translation_service.py.
_accepted: Dict[str, Dict[str, str]] = {}
_reported: Set[tuple[str, str]] = set()


def lay_over(languages_: Dict[str, Any]) -> None:
    """Use these texts before the ones in the files. A text whose placeholders differ is left out."""
    _accepted.clear()
    for language, texts in languages_.items():
        if language in _catalogues and isinstance(texts, dict):
            _accepted[language] = {key: value for key, value in texts.items() if isinstance(value, str) and value and _same_places(key, value)}


def _same_places(key: str, value: str) -> bool:
    try:
        return placeholders(key) == placeholders(value)
    except ValueError:
        return False


def _find(language: str, text: str) -> Optional[str]:
    return _accepted.get(language, {}).get(text) or _catalogues.get(language, {}).get(text)


def languages() -> Dict[str, str]:
    """Return every available language as code and name, English first."""
    return {ENGLISH: "English", **{code: texts.get(NAME_KEY) or code for code, texts in _catalogues.items()}}


def match_language(locale: Any) -> Optional[str]:
    """Return the language for a Discord locale (``es-ES`` finds ``es``), or None if there is none."""
    wanted = str(locale or "").lower()
    available = {code.lower(): code for code in languages()}
    return available.get(wanted) or available.get(wanted.split("-")[0])


def _report(language: str, text: str, problem: object) -> None:
    """Log a broken translation once, not on every message."""
    if (language, text) not in _reported:
        _reported.add((language, text))
        logger.error("Translation '%s' of %r is broken: %s", language, text, problem)


# ------------------------------------------------------------------ texts
def mark(text: str) -> str:
    """Mark a text that is stored now and passed to ``t`` later, so that it reaches the language files."""
    return text


def t(text: str, locale: Any, /, **values: Any) -> str:
    """Translate ``text`` and fill in its ``{placeholders}``. Falls back to English and never raises."""
    language = match_language(locale) or ENGLISH
    for template in (_find(language, text), text):
        if not template:
            continue
        try:
            return template.format(**values)
        except (AttributeError, IndexError, KeyError, TypeError, ValueError) as exc:
            _report(language, text, repr(exc))
    return text


def tn(singular: str, plural: str, count: int, locale: Any, /, **values: Any) -> str:
    """Translate a text that depends on a number, which is available as ``{count}``."""
    return t(singular if count == 1 else plural, locale, count=count, **values)


# ------------------------------------------------------------------ which language
def server_language(bot: Any, guild: Optional[discord.Guild]) -> Optional[str]:
    """Return the language chosen with ``/settings language``, or None if it is automatic."""
    profiles = getattr(bot, "profile_manager", None)
    if not profiles or not guild:
        return None
    return match_language(profiles.get(guild.id).language)


def language_for(inter: discord.Interaction, *, public: bool = False) -> str:
    """Return the language for an answer: private ones follow the user, public ones the server."""
    locale = (inter.guild_locale or inter.locale) if public else inter.locale
    return server_language(inter.client, inter.guild) or match_language(locale) or ENGLISH


def guild_language(bot: Any, guild: Optional[discord.Guild]) -> str:
    """Return the language for a message that no command asked for."""
    return server_language(bot, guild) or match_language(getattr(guild, "preferred_locale", None)) or ENGLISH


# ------------------------------------------------------------------ slash commands
class CommandTranslator(app_commands.Translator):
    """Translate descriptions and choices of the slash commands. Command names stay English."""

    NAMES = (Location.command_name, Location.group_name, Location.parameter_name)

    async def translate(
        self, string: app_commands.locale_str, locale: discord.Locale, context: app_commands.TranslationContextTypes
    ) -> Optional[str]:
        language = match_language(locale)
        if language is None or context.location in self.NAMES:
            return None
        translated = _find(language, string.message)
        if translated and len(translated) > MAX_COMMAND_TEXT:
            _report(language, string.message, f"longer than {MAX_COMMAND_TEXT} characters")
            return None
        return translated or None


# ------------------------------------------------------------------ tools for translators
# Helpers that translate a text which is not their first argument (src/utils/tone.py, src/utils/replies.py).
_TEXT_POSITION = {"short_answer": 1, "say": 2}


def _literals(node: ast.expr) -> List[str]:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return [node.value]
    if isinstance(node, ast.IfExp):
        return _literals(node.body) + _literals(node.orelse)
    return []


def collect_keys() -> Dict[str, bool]:
    """Return every text in the code, in order. The value is True for texts of slash commands."""
    keys: Dict[str, bool] = {}
    for path in sorted(SOURCE_DIR.rglob("*.py")):
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            if not isinstance(node, ast.Call):
                continue
            texts: List[ast.expr] = []
            command = False
            if isinstance(node.func, ast.Name) and node.func.id in ("t", "mark", "tn"):
                texts = node.args[: 2 if node.func.id == "tn" else 1]
            elif isinstance(node.func, ast.Name) and node.func.id in _TEXT_POSITION:
                position = _TEXT_POSITION[node.func.id]
                texts = node.args[position : position + 1]
            elif isinstance(node.func, ast.Attribute):
                wanted = {"command": "description", "Group": "description", "Choice": "name"}.get(node.func.attr)
                command = True
                texts = [kw.value for kw in node.keywords if node.func.attr == "describe" or (wanted and kw.arg == wanted)]
            for text in (literal for entry in texts for literal in _literals(entry)):
                keys[text] = keys.get(text, False) or command
    return keys


def placeholders(text: str) -> Set[str]:
    """Return the names of all ``{placeholders}`` in a text."""
    return {name for _, name, _, _ in Formatter().parse(text) if name is not None}


def problems(language: str) -> List[str]:
    """Return what is wrong with a language file, one line per text."""
    texts = _catalogues.get(language, {})
    keys = collect_keys()
    found = [] if texts.get(NAME_KEY) else [f"missing: {NAME_KEY}"]
    for key, command in keys.items():
        translated = texts.get(key)
        if not translated:
            found.append(f"missing: {key}")
            continue
        try:
            matches = placeholders(translated) == placeholders(key)
        except ValueError:
            matches = False
        if not matches:
            found.append(f"placeholders differ: {key}")
        if command and len(translated) > MAX_COMMAND_TEXT:
            found.append(f"longer than {MAX_COMMAND_TEXT} characters: {key}")
    return found + [f"no longer used: {key}" for key in texts if key != NAME_KEY and key not in keys]


def write_template(language: str) -> Path:
    """Write a language file with every key. Existing translations are kept."""
    path = LOCALES_DIR / f"{language}.json"
    existing = json.loads(path.read_text("utf-8")) if path.exists() else {}
    texts = {key: existing.get(key, "") for key in (NAME_KEY, *collect_keys())}
    path.write_text(json.dumps(texts, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return path


def write_sources() -> Path:
    """Write every text with its German version for /translate on the website, which cannot read this code."""
    german = _catalogues.get("de", {})
    texts = {key: {"de": german.get(key, ""), **({"command": True} if command else {})} for key, command in collect_keys().items()}
    WEBSITE_LIST.parent.mkdir(parents=True, exist_ok=True)
    WEBSITE_LIST.write_text(json.dumps(texts, ensure_ascii=False, indent=1) + "\n", "utf-8")
    return WEBSITE_LIST


def main(arguments: List[str]) -> int:
    if len(arguments) == 2 and arguments[0] == "template":
        print(f"Wrote {write_template(arguments[1])}")
        return 0
    if arguments == ["check"]:
        results = {language: problems(language) for language in _catalogues}
        for language, found in results.items():
            print(f"{language}: {len(found)} problem(s)", *found, sep="\n  ")
        return 1 if any(results.values()) else 0
    if arguments == ["sources"]:
        print(f"Wrote {write_sources()}")
        return 0
    print("Usage: python -m src.utils.i18n template <language> | check | sources")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
