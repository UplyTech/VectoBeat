"""Translations for every text a Discord user sees.

The English text in the code is the key. ``src/locales/<language>.json`` maps it
to the translation, so a new language only needs a new file (see docs/translations.md).
Names of commands have keys of their own, see src/utils/command_names.py.
``python -m src.utils.translation_checks`` writes and checks the files.
"""

from __future__ import annotations

from typing import Any, Dict, Optional, Set

import discord

from src.utils import command_names, command_links
from src.utils.language_files import ENGLISH, NAME_KEY, _load, _ready, _same_places
from src.utils.translation_reports import _report

# Stored for a server that has not chosen a language.
AUTOMATIC = "auto"
_catalogues = _load()
_online: Set[str] = _ready(_catalogues)
# Accepted on the website, see src/services/translation_service.py.
_accepted: Dict[str, Dict[str, str]] = {}
# Languages the website has put online, with their names.
_announced: Dict[str, str] = {}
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


def names_are_used() -> bool:
    return _with_names


def learn_commands(tree: Any) -> None:
    """Take the names for the commands that are loaded now."""
    command_names.learn(tree)
    _names.clear()


def match_language(locale: Any) -> Optional[str]:
    """Return the language for a Discord locale (``es-ES`` finds ``es``), or None if there is none."""
    wanted = str(locale or "").lower()
    available = {code.lower(): code for code in languages()}
    return available.get(wanted) or available.get(wanted.split("-")[0])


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
            return command_links.write(template, names_of(language) if "`" in template else {}).format(**values)
        except (AttributeError, IndexError, KeyError, TypeError, ValueError) as exc:
            _report(language, text, repr(exc))
    return text


def tn(singular: str, plural: str, count: int, locale: Any, /, **values: Any) -> str:
    """Translate a text that depends on a number, which is available as ``{count}``."""
    return t(singular if count == 1 else plural, locale, count=count, **values)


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
