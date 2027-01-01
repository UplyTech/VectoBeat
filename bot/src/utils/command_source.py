"""Reads the commands from the source files."""

from __future__ import annotations

import ast
from functools import lru_cache
from pathlib import Path
from typing import Dict, Mapping, Optional, Tuple

COMMANDS_DIR = Path(__file__).resolve().parents[1] / "commands"
# Every command and group, in order, with its options: {"playlist": (), "playlist save": ("name", …)}
Structure = Mapping[str, Tuple[str, ...]]

def _named(call: ast.Call) -> Optional[str]:
    return _text(call, "name") or None


@lru_cache(maxsize=1)
def from_source() -> Structure:
    """Read the commands from the code without starting the bot."""
    found: Dict[str, Tuple[str, ...]] = {}
    trees = [ast.parse(path.read_text("utf-8")) for path in sorted(COMMANDS_DIR.rglob("*.py"))]
    # A group and its commands may stand in different files.
    groups: Dict[str, str] = {}
    for tree in trees:
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call) and getattr(node.value.func, "attr", "") == "Group":
                name = _named(node.value)
                if name and isinstance(node.targets[0], ast.Name):
                    groups[node.targets[0].id] = name
                    found[name] = ()
    for tree in trees:
        for node in ast.walk(tree):
            if not isinstance(node, ast.AsyncFunctionDef):
                continue
            for mark in node.decorator_list:
                if not (isinstance(mark, ast.Call) and isinstance(mark.func, ast.Attribute) and mark.func.attr == "command"):
                    continue
                owner = getattr(mark.func.value, "id", "")
                name = _named(mark) or node.name
                # self and the interaction come first.
                options = tuple(entry.arg for entry in node.args.args[2:])
                found[f"{groups[owner]} {name}" if owner in groups else name] = options
    return found


@lru_cache(maxsize=1)
def explained() -> Dict[str, str]:
    """Return what each name stands for, for the people who translate it."""
    found: Dict[str, str] = {}
    for path in sorted(COMMANDS_DIR.rglob("*.py")):
        for node in ast.walk(ast.parse(path.read_text("utf-8"))):
            if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call) and getattr(node.value.func, "attr", "") == "Group":
                found[f"group {_named(node.value)}"] = _text(node.value, "description")
            for mark in node.decorator_list if isinstance(node, ast.AsyncFunctionDef) else []:
                if not (isinstance(mark, ast.Call) and isinstance(mark.func, ast.Attribute)):
                    continue
                if mark.func.attr == "command":
                    owner = getattr(mark.func.value, "id", "")
                    found[f"{owner} {_named(mark) or getattr(node, 'name', '')}"] = _text(mark, "description")
                elif mark.func.attr == "describe":
                    for option in mark.keywords:
                        if isinstance(option.value, ast.Constant):
                            found.setdefault(f"{option.arg}:", str(option.value.value))
    # A group is called like its variable, a command without one stands directly on app_commands.
    named = {}
    for path_ in from_source():
        parent, _, word = path_.rpartition(" ")
        about = found.get(f"{parent} {word}") if parent else found.get(f"app_commands {word}") or found.get(f"group {word}")
        if about:
            named[f"/{path_}"] = about
    return {**named, **{key: text for key, text in found.items() if key.endswith(":")}}


def _text(call: ast.Call, name: str) -> str:
    return next((str(kw.value.value) for kw in call.keywords if kw.arg == name and isinstance(kw.value, ast.Constant)), "")
