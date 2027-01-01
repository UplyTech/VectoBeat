"""Checks the language files and writes the lists of texts.

    python -m src.utils.translation_checks template fr   # write src/locales/fr.json with every key
    python -m src.utils.translation_checks check         # list what is missing in each language
    python -m src.utils.translation_checks sources       # write the list that the website shows on /translate
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Dict, List

from src.utils import i18n, command_names, command_source, command_links
from src.utils.language_files import COMPLETE, LOCALES_DIR, NAME_KEY, SOURCE_DIR, _filled, _ready, placeholders
from src.utils.translation_keys import COMMAND_NAME, COMMAND_TEXT, collect_keys, collect_places

WEBSITE_LIST = SOURCE_DIR.parents[1] / "frontend" / "lib" / "i18n" / "texts" / "bot.json"
WEBSITE_NAMES = WEBSITE_LIST.with_name("commands.json")
# Discord rejects longer descriptions and choice names, and with them every command.
MAX_COMMAND_TEXT = 100

def name_problems(texts: Dict[str, str]) -> List[str]:
    """Return which names of commands Discord would refuse, or that are there twice."""
    _names_, wrong = command_names.table(texts.get, command_source.from_source())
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
    if sorted(command_links._MENTION.findall(translated)) != sorted(command_links._MENTION.findall(key)):
        found.append(f"commands have to stay in English, the bot translates them: {key}")
    if kind == COMMAND_TEXT and len(translated) > MAX_COMMAND_TEXT:
        found.append(f"longer than {MAX_COMMAND_TEXT} characters: {key}")
    return found


def problems(language: str, complete: bool = True) -> List[str]:
    """Return what is wrong with a language file, one line per text. ``complete``: a missing text counts too."""
    texts = i18n._catalogues.get(language, {})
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
    german = i18n._catalogues.get(COMPLETE, {})
    places = collect_places()
    keys = collect_keys()
    from src.utils.prefix_names import OWN_COMMANDS  # it needs this module itself

    about = {**command_source.explained(), **{f"!{name}": text for name, text in OWN_COMMANDS.items()}}
    texts = {
        key: {"de": german.get(key, ""), **({"kind": kind} if kind else {}), **({"about": about[key]} if key in about else {}),
              "at": list(dict.fromkeys(places[key]))[:3]}
        for key, kind in keys.items()
    }
    commands = command_source.from_source()
    names = {
        language: {key: said for key, kind in keys.items() if kind == COMMAND_NAME and (said := found.get(key))}
        for language, found in i18n._catalogues.items()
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
        ready = _ready(i18n._catalogues)
        needed = len(collect_keys())
        results = {language: problems(language, complete=language in ready) for language in i18n._catalogues}
        for language, found in results.items():
            state = "" if language in ready else f", {_filled(i18n._catalogues[language])} of {needed} texts, not online yet"
            print(f"{language}: {len(found)} problem(s){state}", *found, sep="\n  ")
        return 1 if any(results.values()) else 0
    if arguments == ["sources"]:
        print(f"Wrote {write_sources()} and {WEBSITE_NAMES.name}")
        return 0
    print("Usage: python -m src.utils.translation_checks template <language> | check | sources")
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
