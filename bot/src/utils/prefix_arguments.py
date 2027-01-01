"""Reads what someone typed after a command."""

from __future__ import annotations

import re
from typing import Any, Dict, List, Optional, Tuple

import discord
from discord import app_commands

from src.utils.i18n import t


def _split(text: str) -> Tuple[str, str]:
    """Return the first word in small letters, and the rest."""
    parts = text.split(maxsplit=1)
    return (parts[0].lower() if parts else ""), (parts[1] if len(parts) > 1 else "")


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
