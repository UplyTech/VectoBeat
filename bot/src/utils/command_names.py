"""Names of the slash commands in every language.

In the language files a name has a key of its own, next to all other texts:

    "/playlist save": "speichern"    the last word of a command or group
    "query:": "lied"                 an option, the same wherever it appears
    "!search": "suchen"              a command that only exists as a chat message

Discord refuses all commands when a single name is wrong. So a name that breaks a rule, or that two
commands next to each other share, is left out and stays English.
"""

from __future__ import annotations

import ast
import re
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import Any, Callable, Dict, Iterable, List, Mapping, Optional, Sequence, Tuple

import discord
from discord import app_commands

COMMANDS_DIR = Path(__file__).resolve().parents[1] / "commands"
MAX_NAME = 32
# Every command and group, in order, with its options: {"playlist": (), "playlist save": ("name", …)}
Structure = Mapping[str, Tuple[str, ...]]
Find = Callable[[str], Optional[str]]

_learned: Optional[Structure] = None
# Discord's own numbers of the outermost commands. With them a command in a message can be tapped.
numbers: Dict[str, int] = {}
# Discord describes command links only with the English name. If a link with a translated name
# ever stops working, False brings the English one back; the name in the language then stands beside it.
TRANSLATED_LINKS = True


# ------------------------------------------------------------------ which commands there are
def learn(tree: Any) -> None:
    """Remember the commands of the running bot. Before that the ones in the source files count."""
    global _learned
    found: Dict[str, Tuple[str, ...]] = {}
    for command in tree.walk_commands():
        found[command.qualified_name] = tuple(entry.name for entry in getattr(command, "parameters", ()))
    _learned = found or None


def structure() -> Structure:
    return _learned if _learned is not None else from_source()


def _named(call: ast.Call) -> Optional[str]:
    return _text(call, "name") or None


@lru_cache(maxsize=1)
def from_source() -> Structure:
    """Read the commands from the code without starting the bot."""
    found: Dict[str, Tuple[str, ...]] = {}
    for path in sorted(COMMANDS_DIR.glob("*.py")):
        tree = ast.parse(path.read_text("utf-8"))
        groups: Dict[str, str] = {}
        for node in ast.walk(tree):
            if isinstance(node, ast.Assign) and isinstance(node.value, ast.Call) and getattr(node.value.func, "attr", "") == "Group":
                name = _named(node.value)
                if name and isinstance(node.targets[0], ast.Name):
                    groups[node.targets[0].id] = name
                    found[name] = ()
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
    for path in sorted(COMMANDS_DIR.glob("*.py")):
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


def keys(commands: Optional[Structure] = None) -> List[str]:
    """Return the keys of all names, commands first."""
    known = structure() if commands is None else commands
    options = dict.fromkeys(f"{option}:" for entry in known.values() for option in entry)
    return [*(f"/{path}" for path in known), *options]


# ------------------------------------------------------------------ what Discord allows
def is_valid(name: str) -> bool:
    """Small letters and digits of any language, hyphen and underscore, 32 characters at most."""
    if not 1 <= len(name) <= MAX_NAME or name != name.lower():
        return False
    return all(letter in "-_\u02bc" or unicodedata.category(letter)[0] in "LN" for letter in name)


def _siblings(commands: Structure) -> Iterable[List[Tuple[str, str]]]:
    """Return what stands next to each other and must differ, as key and English name."""
    levels: Dict[str, List[Tuple[str, str]]] = {}
    for path, options in commands.items():
        parent, _, word = path.rpartition(" ")
        levels.setdefault(parent, []).append((f"/{path}", word))
        if options:
            yield [(f"{option}:", option) for option in options]
    yield from levels.values()


def table(find: Find, commands: Optional[Structure] = None) -> Tuple[Dict[str, str], Dict[str, str]]:
    """Return the usable names of a language by key, and what is wrong with the others."""
    known = structure() if commands is None else commands
    names: Dict[str, str] = {}
    wrong: Dict[str, str] = {}
    for key in keys(known):
        name = find(key)
        if not name:
            continue
        if is_valid(name):
            names[key] = name
        else:
            wrong[key] = f"not allowed as a name: {name}"
    # Leaving one out brings its English name back, which may be in the way of another one.
    while True:
        twice = set()
        for level in _siblings(known):
            taken: Dict[str, List[str]] = {}
            for key, english in level:
                taken.setdefault(names.get(key, english), []).append(key)
            twice |= {key for same in taken.values() if len(same) > 1 for key in same if key in names}
        if not twice:
            return names, wrong
        for key in twice:
            wrong[key] = f"already the name of something next to it: {names.pop(key)}"


# ------------------------------------------------------------------ names in a sentence
def path_in(path: str, names: Mapping[str, str]) -> str:
    """``playlist save`` -> ``playlist speichern``"""
    words = path.split()
    return " ".join(names.get(f"/{' '.join(words[: place + 1])}", word) for place, word in enumerate(words))


def english_path(typed: str, names: Mapping[str, str]) -> Optional[str]:
    """Return the command for a name in any mix of English and the language, or None."""
    wanted = " ".join(typed.strip().lstrip("/").lower().split())
    known = structure()
    if wanted in known:
        return wanted
    for path in known:
        words, given = path.split(), wanted.split()
        if len(words) == len(given) and all(
            word in (own, names.get(f"/{' '.join(words[: place + 1])}")) for place, (own, word) in enumerate(zip(words, given))
        ):
            return path
    return None


def _split(line: str) -> Tuple[Optional[str], str]:
    """Return the command at the beginning of a line and what follows it."""
    words = line.split()
    known = structure()
    for length in range(min(3, len(words)), 0, -1):
        path = " ".join(words[:length])
        if path in known:
            return path, " ".join(words[length:])
    return None, line


def link(path: str, names: Mapping[str, str]) -> Optional[str]:
    """Return a command that can be tapped, or None while Discord's number of it is not known."""
    number = numbers.get(path.split()[0])
    if not number or any(other.startswith(f"{path} ") for other in structure()):  # a group cannot be sent
        return None
    own = path_in(path, names)
    if TRANSLATED_LINKS or own == path:
        return f"</{own}:{number}>"
    return f"</{path}:{number}> (/{own})"


_MENTION = re.compile(r"`/([a-z][^`]*)`")
_CHAT = re.compile(r"`\{prefix\}([a-z]+)`")
_PLAIN = re.compile(r"(?<![\w/])/([a-z][a-z-]*(?: [a-z][a-z-]*)?)")


def write(text: str, names: Mapping[str, str]) -> str:
    """Put the names of a language into a sentence, as something to tap where that is possible."""
    if "`/" not in text and "`{prefix}" not in text:
        return text

    def command(match: re.Match[str]) -> str:
        path, rest = _split(match.group(1))
        if path is None:
            return match.group(0)
        if not rest:
            return link(path, names) or f"`/{path_in(path, names)}`"
        given = re.sub(r"(\w+):", lambda option: f"{names.get(option.group(0), option.group(1))}:" if option.group(1) in structure()[path] else option.group(0), rest)
        return f"`/{path_in(path, names)} {given}`"

    text = _MENTION.sub(command, text)
    return _CHAT.sub(lambda match: f"`{{prefix}}{path_in(match.group(1), names)}`", text)


def write_plain(text: str, names: Mapping[str, str]) -> str:
    """The same for descriptions of commands, where Discord shows neither links nor code."""

    def command(match: re.Match[str]) -> str:
        path, rest = _split(match.group(1))
        return match.group(0) if path is None else f"/{path_in(path, names)}{f' {rest}' if rest else ''}"

    return _PLAIN.sub(command, text) if "/" in text else text


# ------------------------------------------------------------------ for Discord
def key_of(location: app_commands.TranslationContextLocation, data: Any) -> Optional[str]:
    """Return the key of the name that Discord asks for."""
    if location is app_commands.TranslationContextLocation.parameter_name:
        return f"{data.name}:"
    if isinstance(data, app_commands.ContextMenu):
        return None
    return f"/{data.qualified_name}"


def remember_numbers(commands: Sequence[Any]) -> None:
    numbers.clear()
    numbers.update({entry.name: int(entry.id) for entry in commands if getattr(entry, "type", None) in (None, discord.AppCommandType.chat_input)})
