"""Translations for every text a Discord user sees.

The English text in the code is the key. ``src/locales/<language>.json`` maps it
to the translation, so a new language only needs a new file (see docs/translations.md).
Names of commands have keys of their own, see src/utils/command_names.py:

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
from typing import Any, Callable, Dict, List, Optional, Set

import discord
from discord import app_commands
from discord.app_commands import TranslationContextLocation as Location

from src.utils import command_names

SOURCE_DIR = Path(__file__).resolve().parents[1]
LOCALES_DIR = SOURCE_DIR / "locales"
WEBSITE_LIST = SOURCE_DIR.parents[1] / "frontend" / "lib" / "i18n" / "texts" / "bot.json"
WEBSITE_NAMES = WEBSITE_LIST.with_name("commands.json")
ENGLISH = "en"
# German has every text and is the measure for the others.
COMPLETE = "de"
# A language is offered to everybody from this share of the texts on (frontend/lib/i18n/share.ts).
ONLINE_FROM = 0.8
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


def _filled(texts: Dict[str, str]) -> int:
    return sum(1 for key, value in texts.items() if value and key != NAME_KEY)


def _ready(catalogues: Dict[str, Dict[str, str]]) -> Set[str]:
    """Return the languages whose file alone is far enough to be offered."""
    needed = _filled(catalogues.get(COMPLETE, {})) * ONLINE_FROM
    return {code for code, texts in catalogues.items() if code == COMPLETE or (needed and _filled(texts) >= needed)}


_catalogues = _load()
_online: Set[str] = _ready(_catalogues)
# Accepted on the website, see src/services/translation_service.py.
_accepted: Dict[str, Dict[str, str]] = {}
# Languages the website has put online, with their names.
_announced: Dict[str, str] = {}
_reported: Set[tuple[str, str]] = set()
_names: Dict[tuple[Any, ...], Dict[str, str]] = {}
_with_names = True
_version = 0


def lay_over(languages_: Dict[str, Any], online: Optional[Dict[str, Any]] = None) -> None:
    """Use these texts before the ones in the files. A text whose placeholders differ is left out.

    ``online`` are the languages that everybody can use. Without it the files decide.
    """
    global _version
    _version += 1
    _accepted.clear()
    _announced.clear()
    _names.clear()
    _announced.update({code: str(name) for code, name in (online or {}).items() if code != ENGLISH})
    for language, texts in languages_.items():
        if isinstance(texts, dict):
            _accepted[language] = {key: value for key, value in texts.items() if isinstance(value, str) and value and _same_places(key, value)}


def _same_places(key: str, value: str) -> bool:
    try:
        return placeholders(key) == placeholders(value)
    except ValueError:
        return False


def _find(language: str, text: str) -> Optional[str]:
    return _accepted.get(language, {}).get(text) or _catalogues.get(language, {}).get(text)


def translation_of(key: str, locale: Any) -> Optional[str]:
    """Return a translation as it is stored, or None."""
    language = match_language(locale) or ENGLISH
    return None if language == ENGLISH else _find(language, key)


def languages() -> Dict[str, str]:
    """Return every language that is online as code and name, English first. The others are still being translated."""
    files = {code: texts.get(NAME_KEY) or code for code, texts in _catalogues.items() if code in _online or code in _announced}
    return {ENGLISH: "English", **files, **{code: name for code, name in _announced.items() if code not in files}}


def names_of(locale: Any) -> Dict[str, str]:
    """Return the names of commands and options in a language, by their key. English has none."""
    language = match_language(locale) or ENGLISH
    if language == ENGLISH or not _with_names:
        return {}
    known = command_names.structure()
    mark_ = (language, id(_catalogues), id(known), len(known))
    if mark_ not in _names:
        names, wrong = command_names.table(lambda key: _find(language, key), known)
        for key, problem in wrong.items():
            _report(language, key, problem)
        _names[mark_] = names
    return _names[mark_]


def texts_version() -> int:
    """Changes with every new set of accepted texts."""
    return _version


def use_names(on: bool) -> bool:
    """Off: all commands keep their English names, everywhere. Returns what it was before."""
    global _with_names
    before, _with_names = _with_names, on
    return before


def learn_commands(tree: Any) -> None:
    """Take the names for the commands that are loaded now."""
    command_names.learn(tree)
    _names.clear()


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
    """Translate ``text`` and fill in its ``{placeholders}``. Falls back to English and never raises.

    Commands stand in it as `` `/play` `` in English, in the translation too. They come out with their
    name in the language, and can be tapped as soon as Discord's number of the command is known.
    """
    language = match_language(locale) or ENGLISH
    for template in (_find(language, text), text):
        if not template:
            continue
        try:
            return command_names.write(template, names_of(language) if "`" in template else {}).format(**values)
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
    """Names, descriptions and choices of the slash commands. What Discord would refuse stays English."""

    NAMES = (Location.command_name, Location.group_name, Location.parameter_name)

    async def translate(
        self, string: app_commands.locale_str, locale: discord.Locale, context: app_commands.TranslationContextTypes
    ) -> Optional[str]:
        language = match_language(locale)
        if language is None or language == ENGLISH:
            return None
        if context.location in self.NAMES:
            return self._name(string.message, language, context)
        translated = _find(language, string.message)
        if translated and context.location is not Location.choice_name:
            translated = command_names.write_plain(translated, names_of(language))
        if translated and len(translated) > MAX_COMMAND_TEXT:
            _report(language, string.message, f"longer than {MAX_COMMAND_TEXT} characters")
            return None
        return translated or None

    def _name(self, english: str, language: str, context: app_commands.TranslationContextTypes) -> Optional[str]:
        key = command_names.key_of(context.location, context.data)
        if key is not None:
            return names_of(language).get(key)
        # A context menu may have capitals and spaces.
        menu = _find(language, english) if _with_names else None
        return menu if menu and len(menu) <= command_names.MAX_NAME else None


# ------------------------------------------------------------------ tools for translators
# Helpers that translate a text which is not their first argument (src/utils/tone.py, src/utils/replies.py).
_TEXT_POSITION = {"short_answer": 1, "say": 2}
# What a key is: words of the bot, the text of a command, or the name of one.
WORDS, COMMAND_TEXT, COMMAND_NAME = "", "text", "name"


def _literals(node: ast.expr) -> List[str]:
    if isinstance(node, ast.Constant) and isinstance(node.value, str):
        return [node.value]
    if isinstance(node, ast.IfExp):
        return _literals(node.body) + _literals(node.orelse)
    return []


def _own_chat_commands(node: ast.AST) -> List[str]:
    """Return the keys of the commands that only exist as a chat message, see src/utils/prefix.py."""
    if isinstance(node, ast.AnnAssign) and getattr(node.target, "id", "") == "OWN_COMMANDS" and isinstance(node.value, ast.Dict):
        return [f"!{key.value!s}" for key in node.value.keys if isinstance(key, ast.Constant)]
    return []


def collect_places() -> Dict[str, List[str]]:
    """Return every text with the files it stands in."""
    places: Dict[str, List[str]] = {}
    _collect(lambda text, _kind, file: places.setdefault(text, []).append(file))
    return places


def collect_keys() -> Dict[str, str]:
    """Return every text in the code, in order, with its kind: WORDS, COMMAND_TEXT or COMMAND_NAME."""
    keys: Dict[str, str] = {}

    def add(text: str, kind: str, _file: str) -> None:
        keys[text] = keys.get(text) or kind

    _collect(add)
    return keys


def _collect(add: Callable[[str, str, str], None]) -> None:
    for path in sorted(SOURCE_DIR.rglob("*.py")):
        file = path.relative_to(SOURCE_DIR).as_posix()
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            for name in _own_chat_commands(node):
                add(name, COMMAND_NAME, file)
            if not isinstance(node, ast.Call):
                continue
            texts: List[ast.expr] = []
            kind = WORDS
            if isinstance(node.func, ast.Name) and node.func.id in ("t", "mark", "tn"):
                texts = node.args[: 2 if node.func.id == "tn" else 1]
            elif isinstance(node.func, ast.Name) and node.func.id in _TEXT_POSITION:
                position = _TEXT_POSITION[node.func.id]
                texts = node.args[position : position + 1]
            elif isinstance(node.func, ast.Attribute):
                wanted = {"command": "description", "Group": "description", "Choice": "name", "ContextMenu": "name", "context_menu": "name"}.get(node.func.attr)
                kind = COMMAND_TEXT
                texts = [kw.value for kw in node.keywords if node.func.attr == "describe" or (wanted and kw.arg == wanted)]
            for text in (literal for entry in texts for literal in _literals(entry)):
                add(text, kind, file)
    for key in command_names.keys(command_names.from_source()):
        add(key, COMMAND_NAME, "commands")


def placeholders(text: str) -> Set[str]:
    """Return the names of all ``{placeholders}`` in a text."""
    return {name for _, name, _, _ in Formatter().parse(text) if name is not None}


def name_problems(texts: Dict[str, str]) -> List[str]:
    """Return which names of commands Discord would refuse, or that are there twice."""
    _names_, wrong = command_names.table(texts.get, command_names.from_source())
    chat = [f"not allowed as a name: {key}" for key, value in texts.items() if key.startswith("!") and value and not command_names.is_valid(value)]
    return [f"{problem} ({key})" for key, problem in wrong.items()] + chat


def text_problems(key: str, translated: str, kind: str) -> List[str]:
    """Return what is wrong with one translation, apart from names."""
    found = []
    try:
        matches = placeholders(translated) == placeholders(key)
    except ValueError:
        matches = False
    if not matches:
        found.append(f"placeholders differ: {key}")
    if sorted(command_names._MENTION.findall(translated)) != sorted(command_names._MENTION.findall(key)):
        found.append(f"commands have to stay in English, the bot translates them: {key}")
    if kind == COMMAND_TEXT and len(translated) > MAX_COMMAND_TEXT:
        found.append(f"longer than {MAX_COMMAND_TEXT} characters: {key}")
    return found


def problems(language: str, complete: bool = True) -> List[str]:
    """Return what is wrong with a language file, one line per text. ``complete``: a missing text counts too."""
    texts = _catalogues.get(language, {})
    keys = collect_keys()
    found = [] if texts.get(NAME_KEY) else [f"missing: {NAME_KEY}"]
    for key, kind in keys.items():
        translated = texts.get(key)
        if translated:
            found += text_problems(key, translated, kind)
        elif complete:
            found.append(f"missing: {key}")
    return found + name_problems(texts) + [f"no longer used: {key}" for key in texts if key != NAME_KEY and key not in keys]


def write_template(language: str) -> Path:
    """Write a language file with every key. Existing translations are kept."""
    path = LOCALES_DIR / f"{language}.json"
    existing = json.loads(path.read_text("utf-8")) if path.exists() else {}
    texts = {key: existing.get(key, "") for key in (NAME_KEY, *collect_keys())}
    path.write_text(json.dumps(texts, ensure_ascii=False, indent=2) + "\n", "utf-8")
    return path


def write_sources() -> Path:
    """Write what the website needs and cannot read from this code.

    ``bot.json`` has every text with its German version for /translate, ``commands.json`` the names of the commands.
    """
    german = _catalogues.get(COMPLETE, {})
    places = collect_places()
    keys = collect_keys()
    from src.utils.prefix import OWN_COMMANDS  # it needs this module itself

    about = {**command_names.explained(), **{f"!{name}": text for name, text in OWN_COMMANDS.items()}}
    texts = {
        key: {"de": german.get(key, ""), **({"kind": kind} if kind else {}), **({"about": about[key]} if key in about else {}),
              "at": list(dict.fromkeys(places[key]))[:3]}
        for key, kind in keys.items()
    }
    commands = command_names.from_source()
    names = {
        language: {key: said for key, kind in keys.items() if kind == COMMAND_NAME and (said := found.get(key))}
        for language, found in _catalogues.items()
    }
    WEBSITE_LIST.parent.mkdir(parents=True, exist_ok=True)
    WEBSITE_LIST.write_text(json.dumps(texts, ensure_ascii=False, indent=1) + "\n", "utf-8")
    listed = {"commands": {f"/{path}": list(options) for path, options in commands.items()}, "names": {code: found for code, found in names.items() if found}}
    WEBSITE_NAMES.write_text(json.dumps(listed, ensure_ascii=False, indent=1) + "\n", "utf-8")
    return WEBSITE_LIST


def main(arguments: List[str]) -> int:
    if len(arguments) == 2 and arguments[0] == "template":
        print(f"Wrote {write_template(arguments[1])}")
        return 0
    if arguments == ["check"]:
        ready = _ready(_catalogues)
        needed = len(collect_keys())
        results = {language: problems(language, complete=language in ready) for language in _catalogues}
        for language, found in results.items():
            state = "" if language in ready else f", {_filled(_catalogues[language])} of {needed} texts, not online yet"
            print(f"{language}: {len(found)} problem(s){state}", *found, sep="\n  ")
        return 1 if any(results.values()) else 0
    if arguments == ["sources"]:
        print(f"Wrote {write_sources()} and {WEBSITE_NAMES.name}")
        return 0
    print("Usage: python -m src.utils.i18n template <language> | check | sources")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
