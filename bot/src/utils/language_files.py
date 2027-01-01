"""Reads the language files."""

from __future__ import annotations

import json
import logging
from pathlib import Path
from string import Formatter
from typing import Dict, Set

SOURCE_DIR = Path(__file__).resolve().parents[1]
LOCALES_DIR = SOURCE_DIR / "locales"
ENGLISH = "en"
# German has every text and is the measure for the others.
COMPLETE = "de"
# A language is offered to everybody from this share of the texts on (frontend/lib/i18n/share.ts).
ONLINE_FROM = 0.8
# Entry in each file with the name of the language, written in that language.
NAME_KEY = "@language"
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


def _same_places(key: str, value: str) -> bool:
    try:
        return placeholders(key) == placeholders(value)
    except ValueError:
        return False


def placeholders(text: str) -> Set[str]:
    """Return the names of all ``{placeholders}`` in a text."""
    return {name for _, name, _, _ in Formatter().parse(text) if name is not None}
