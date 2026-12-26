"""Commands as a chat message, such as ``!play``: their names, and how a message is read."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

import discord
from discord import app_commands

from src.utils.i18n import mark, t

DEFAULT_PREFIX = "!"

# Every command with its other names. scripts/generate_command_reference.py reads the three
# tables below without importing the bot, so they hold plain values only.
PREFIX_COMMANDS: Dict[str, Tuple[str, ...]] = {
    "play": ("p",),
    "search": (),
    "skip": ("s", "next"),
    "voteskip": ("vs",),
    "pause": (),
    "resume": (),
    "stop": (),
    "queue": ("q",),
    "nowplaying": ("np",),
    "volume": ("vol", "v"),
    "loop": (),
    "shuffle": (),
    "replay": (),
    "seek": ("timeshift",),
    "remove": (),
    "move": (),
    "clear": (),
    "lyrics": (),
    "playlist save": (),
    "playlist load": (),
    "playlist list": (),
    "join": ("connect",),
    "leave": ("disconnect",),
    "help": (),
}
# Slash commands with another name.
SLASH_NAMES: Dict[str, str] = {"seek": "timeshift", "join": "connect", "leave": "disconnect"}
# Commands without a slash command.
OWN_COMMANDS: Dict[str, str] = {
    "search": mark("Search for a song and pick one from the list."),
    "lyrics": mark("Show the lyrics of the current song."),
}

_NAMES = {name: command for command, others in PREFIX_COMMANDS.items() for name in (command, *others)}
_FIRST_WORDS = {name.split()[0] for name in _NAMES}
# Short names are too close to the commands of other bots.
_TYPO_NAMES = sorted(name for name in _FIRST_WORDS if len(name) >= 4)
_MIN_TYPO = 3
# The website allows five characters for a prefix.
_ANY_PREFIX = re.compile(rf".{{1,5}}?\s?(?:{'|'.join(sorted(_FIRST_WORDS))})(?=\s|$)", re.IGNORECASE)


# ------------------------------------------------------------------ reading a message
def after_prefix(content: str, prefix: str, bot_id: int) -> Optional[str]:
    """Return what follows the prefix or the mention, or None if the message starts with neither."""
    for mention in (f"<@{bot_id}>", f"<@!{bot_id}>"):
        if content.startswith(mention):
            return content[len(mention):].strip()
    if not prefix or content[: len(prefix)].lower() != prefix.lower():
        return None
    text = content[len(prefix):]
    # "vb play" is a command, "! play" is just a sentence.
    if text[:1].isspace() and not prefix[-1].isalnum():
        return None
    return text.strip()


def might_be_command(content: str, prefix: str, bot_id: int) -> bool:
    """Sort out ordinary messages without looking up the settings. ``prefix`` is the last known one."""
    return after_prefix(content, prefix, bot_id) is not None or _ANY_PREFIX.match(content) is not None


def find_command(text: str) -> Tuple[Optional[str], str]:
    """Return the command and what follows it. ``playlist`` stands for a missing or unknown second word."""
    first, rest = _split(text)
    if first == "playlist":
        second, after = _split(rest)
        return (f"playlist {second}", after) if f"playlist {second}" in PREFIX_COMMANDS else ("playlist", rest)
    return _NAMES.get(first), rest


def similar_command(word: str) -> Optional[str]:
    """Return the command that is one typo away: a missing, extra, wrong or swapped letter."""
    word = word.lower()
    if len(word) < _MIN_TYPO:
        return None
    return next((name for name in _TYPO_NAMES if _one_typo_apart(word, name)), None)


def _split(text: str) -> Tuple[str, str]:
    """Return the first word in small letters, and the rest."""
    parts = text.split(maxsplit=1)
    return (parts[0].lower() if parts else ""), (parts[1] if len(parts) > 1 else "")


def _one_typo_apart(first: str, second: str) -> bool:
    short, long = sorted((first, second), key=len)
    if short == long or len(long) - len(short) > 1:
        return False
    at = next((index for index, letter in enumerate(short) if letter != long[index]), len(short))
    if len(short) < len(long):
        return short[at:] == long[at + 1:]
    swapped = short[at:at + 2] == long[at:at + 2][::-1] and short[at + 2:] == long[at + 2:]
    return swapped or short[at + 1:] == long[at + 1:]


# ------------------------------------------------------------------ the slash command behind it
def slash_command(tree: Any, name: str) -> Optional[app_commands.Command[Any, ..., Any]]:
    """Return the slash command that does the work, or None for the commands without one."""
    first, *others = SLASH_NAMES.get(name, name).split()
    found = tree.get_command(first)
    for other in others:
        found = found.get_command(other) if isinstance(found, app_commands.Group) else None
    return found if isinstance(found, app_commands.Command) else None


def description(tree: Any, name: str) -> str:
    """Return the English description of a command."""
    command = slash_command(tree, name)
    return command.description if command else OWN_COMMANDS.get(name, "")


def typed_parameters(command: Optional[app_commands.Command[Any, ..., Any]]) -> List[app_commands.Parameter]:
    """Return what can be typed. A text takes the rest of the message, so nothing can follow it."""
    parameters: List[app_commands.Parameter] = []
    for parameter in command.parameters if command else []:
        parameters.append(parameter)
        if _is_text(parameter):
            break
    return parameters


def read_arguments(parameters: List[app_commands.Parameter], text: str, lang: str) -> Optional[Dict[str, Any]]:
    """Turn the typed text into arguments. Return None if something is missing or wrong."""
    arguments: Dict[str, Any] = {}
    for parameter in parameters:
        if _is_text(parameter):
            value, text = _without_brackets(text), ""
        else:
            word, text = _split(text)
            value = _choice(parameter, word, lang) if parameter.choices else _number(parameter, word)
            if word and value is None:
                return None
        if value not in (None, ""):
            arguments[parameter.name] = value
        elif parameter.required:
            return None
    return arguments


def choice_names(parameter: app_commands.Parameter, lang: str) -> List[str]:
    return [t(str(choice.name), lang) for choice in parameter.choices]


def _is_text(parameter: app_commands.Parameter) -> bool:
    return parameter.type is discord.AppCommandOptionType.string and not parameter.choices


def _without_brackets(text: str) -> str:
    """``<https://…>`` is how people send a link without a preview."""
    return text[1:-1] if re.fullmatch(r"<https?://[^>\s]+>", text) else text


def _number(parameter: app_commands.Parameter, word: str) -> Optional[int]:
    digits = word.removesuffix("%")
    if not re.fullmatch(r"[0-9]{1,9}", digits):
        return None
    lowest, highest = parameter.min_value, parameter.max_value
    number = int(digits)
    return number if (lowest is None or number >= lowest) and (highest is None or number <= highest) else None


def _choice(parameter: app_commands.Parameter, word: str, lang: str) -> Optional[app_commands.Choice[Any]]:
    wanted = {"track": "song"}.get(word, word)
    for choice, name in zip(parameter.choices, choice_names(parameter, lang)):
        if wanted in (str(choice.name).lower(), name.lower()):
            return choice
    return None
