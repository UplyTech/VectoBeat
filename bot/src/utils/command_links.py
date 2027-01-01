"""Writes commands into texts as links."""

from __future__ import annotations

import re
from typing import Any, Mapping, Optional

from discord import app_commands

from src.utils.command_names import _split, link, path_in, structure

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
