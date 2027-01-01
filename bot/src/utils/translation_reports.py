"""Notes a broken translation once, not on every message."""

from __future__ import annotations

from typing import Set

from src.utils.language_files import logger

_reported: Set[tuple[str, str]] = set()

def _report(language: str, text: str, problem: object) -> None:
    """Log a broken translation once, not on every message."""
    if (language, text) not in _reported:
        _reported.add((language, text))
        logger.error("Translation '%s' of %r is broken: %s", language, text, problem)
