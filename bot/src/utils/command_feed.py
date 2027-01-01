"""The list of commands for the website and as links."""

from __future__ import annotations

import hashlib
import json
from typing import Any, Dict, List, Sequence, Tuple

from src.utils import command_names
from src.utils.command_info import CommandInfo, all_commands
from src.utils.language_files import ENGLISH
from src.utils.i18n import languages, names_of, t
from src.utils.permissions import permission_label


# ------------------------------------------------------------------ for the website
def _translations(entry: CommandInfo) -> Dict[str, Any]:
    texts = [entry.text, entry.area, *(part.text for part in entry.parameters if part.text), *(name for part in entry.parameters for name in part.choices)]
    rights = {permission_label(name, ENGLISH): name for name in entry.needs}
    if entry.topic:
        texts.append(entry.topic.name)
    return {
        language: {
            **{text: said for text in texts if (said := t(text, language)) != text},
            **{label: permission_label(name, language) for label, name in rights.items()},
        }
        for language in languages() if language != ENGLISH
    }


def reference(tree: Any) -> List[Dict[str, Any]]:
    """Return the public list for the website, with the texts in every language of the bot."""
    return [
        {
            "name": entry.slash,
            "description": entry.text,
            "category": entry.area,
            "usage": entry.usage,
            "example": entry.example,
            "words": entry.words,
            "topic": entry.topic.name if entry.topic else None,
            "needs": [permission_label(name, ENGLISH) for name in entry.needs],
            "serverOnly": entry.server_only,
            "chatNames": list(entry.chat_names),
            "parameters": [
                {"name": part.name, "description": part.text, "required": part.required, "type": part.kind,
                 "choices": list(part.choices), "min": part.lowest, "max": part.highest}
                for part in entry.parameters
            ],
            "translations": _translations(entry),
        }
        for entry in all_commands(tree) if not entry.staff
    ]


def version(entries: Sequence[Dict[str, Any]]) -> str:
    """Changes as soon as anything in the list changes."""
    return hashlib.sha256(json.dumps(entries, sort_keys=True, ensure_ascii=False).encode()).hexdigest()[:16]


class CommandLinks:
    """Discord's own numbers of the commands: with them a command in a message can be tapped."""

    def __init__(self, tree: Any) -> None:
        self.tree = tree
        self._known: Tuple[str, ...] = ()

    async def refresh(self) -> None:
        """Ask Discord again only when the loaded commands have changed."""
        names = tuple(sorted(command.name for command in self.tree.get_commands()))
        if names == self._known:
            return
        command_names.remember_numbers(await self.tree.fetch_commands())
        self._known = names

    def show(self, entry: CommandInfo, lang: str = ENGLISH) -> str:
        return command_names.link(entry.name, names_of(lang)) or f"**{entry.slash_in(lang)}**"
