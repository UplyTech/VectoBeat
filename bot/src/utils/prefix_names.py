"""The commands that work as a chat message, and their other names."""

from __future__ import annotations

from typing import Dict, Tuple

from src.utils.i18n import mark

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
