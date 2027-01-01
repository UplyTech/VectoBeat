"""Finds commands for what someone typed."""

from __future__ import annotations

import re
from typing import Any, List, Optional, Sequence, Tuple

from src.commands.help.common import FILLERS, RESULTS
from src.utils import command_names
from src.utils.command_info import CommandInfo, all_commands, usable
from src.utils.language_files import ENGLISH
from src.utils.i18n import names_of, t
from src.utils.part import Part
from src.utils.permissions import permission_label


def _words(text: str) -> List[str]:
    return [word for word in re.findall(r"\w+", text.lower()) if len(word) > 2 and word not in FILLERS]


def _alike(first: str, second: str) -> bool:
    """Return whether two words are the same, or one begins with the other as in "song" and "songs"."""
    short, long = sorted((first, second), key=len)
    return short == long or (len(short) >= 4 and long.startswith(short))


def permission_names(names: Sequence[str], lang: str) -> str:
    return ", ".join(permission_label(name, lang) for name in names)


class HelpSearch(Part):
    """Finds commands for what someone typed."""

    # ------------------------------------------------------------------ what there is
    def entries(self, interaction: Optional[Any] = None) -> List[CommandInfo]:
        """Return every command, or only those the person can use at this place."""
        found = all_commands(self.bot.tree)
        if interaction is None:
            return [entry for entry in found if not entry.staff]
        return usable(found, getattr(interaction, "permissions", None), bool(interaction.guild))

    def search(self, wish: str, lang: Optional[str], entries: Optional[Sequence[CommandInfo]] = None) -> List[CommandInfo]:
        """Return the commands that fit a wish in plain words, the best one first."""
        words, language = _words(wish), lang or ENGLISH
        found = []
        for entry in self.entries() if entries is None else entries:
            inside = " ".join(part for parameter in entry.parameters for part in (t(parameter.text, language) if parameter.text else "", *parameter.choices))
            parts = ((5, _words(entry.words)), (4, _words(f"{entry.name} {entry.slash_in(language)}")), (2, _words(t(entry.text, language))), (1, _words(f"{t(entry.area, language)} {inside}")))
            points = sum(max((weight for weight, terms in parts if any(_alike(word, term) for term in terms)), default=0) for word in words)
            if points:
                found.append((points, entry))
        return [entry for _points, entry in sorted(found, key=lambda pair: -pair[0])[:RESULTS]]

    # ------------------------------------------------------------------ one command
    def _find(self, wanted: str, lang: str) -> Optional[CommandInfo]:
        """Find a command by its name in English or the language, a chat name such as ``np``, or the end of its name."""
        name = command_names.english_path(wanted, names_of(lang)) or " ".join(wanted.strip().lstrip("/").lower().split())
        entries = self.entries()
        tests: Tuple[Any, ...] = (lambda entry: entry.name == name, lambda entry: name in entry.chat_names, lambda entry: entry.name.endswith(f" {name}"))
        return next((entry for test in tests for entry in entries if test(entry)), None) if name else None
