"""Finds every text in the code."""

from __future__ import annotations

import ast
from typing import Callable, Dict, List

from src.utils import command_names, command_source
from src.utils.language_files import SOURCE_DIR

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
    for key in command_names.keys(command_source.from_source()):
        add(key, COMMAND_NAME, "commands")
