"""What the bot can do, read from the running command tree.

/help, the website and the Control Panel all show this list. Nobody maintains it: a
command that is added, renamed, changed or unloaded is right everywhere by itself.
What the code of a command cannot say stands next to it:

    class QuizCommands(commands.Cog):
        help_area = mark("Quiz and karaoke")   # heading, otherwise the name of the file
        help_place = 40                        # smaller comes first

        @app_commands.command(name="karaoke", description="…", extras=about(topic=FUN, words="lyrics songtext"))
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from typing import Any, Dict, Iterable, List, Optional, Sequence, Tuple

import discord
from discord import app_commands

from src.utils import command_names
from src.utils.i18n import ENGLISH, languages, mark, names_of, t
from src.utils.permissions import permission_label
from src.utils.prefix import PREFIX_COMMANDS, SLASH_NAMES

LAST_PLACE = 1000
# Functions with which a command checks the rights of a person, and what they ask for.
OWN_CHECKS = {"_ensure_manage_guild": "manage_guild", "_prepare_settings_update": "manage_guild", "manages_server": "manage_guild", "_is_admin": "administrator"}


@dataclass(frozen=True)
class Topic:
    """A button on the first page of /help. It appears as soon as one command belongs to it."""

    place: int
    emoji: str
    name: str


PLAY = Topic(1, "🎵", mark("Play music"))
PLAYING = Topic(2, "⏯️", mark("While it plays"))
QUEUE = Topic(3, "📜", mark("Queue"))
FUN = Topic(4, "❤️", mark("Favorites and fun"))
SET_UP = Topic(5, "⚙️", mark("Set up"))


def about(*, topic: Optional[Topic] = None, place: int = LAST_PLACE, words: str = "", example: str = "", needs: str = "", staff: bool = False) -> Dict[str, Any]:
    """Describe a command for the help.

    ``words`` are the ones people use for what it does, in any language. ``example`` is what
    could stand behind it. ``needs`` names a right that the command checks by itself.
    """
    return {"topic": topic, "place": place, "words": words, "example": example, "needs": needs, "staff": staff}


@dataclass(frozen=True)
class Parameter:
    name: str
    text: str
    required: bool
    kind: str
    choices: Tuple[str, ...] = ()
    lowest: Optional[float] = None
    highest: Optional[float] = None


@dataclass(frozen=True)
class CommandInfo:
    """All texts are English. ``t`` turns them into the language of the reader."""

    name: str
    text: str
    area: str
    area_place: int
    place: int
    parameters: Tuple[Parameter, ...] = ()
    topic: Optional[Topic] = None
    words: str = ""
    example: str = ""
    needs: Tuple[str, ...] = ()
    server_only: bool = False
    staff: bool = False
    chat_names: Tuple[str, ...] = field(default=())

    @property
    def slash(self) -> str:
        return f"/{self.name}"

    @property
    def usage(self) -> str:
        return self.usage_in(ENGLISH)

    def slash_in(self, lang: str) -> str:
        """The name in a language, such as ``/playlist speichern``."""
        return f"/{command_names.path_in(self.name, names_of(lang))}"

    def usage_in(self, lang: str) -> str:
        """The command with everything that can follow, such as ``/loop <mode>`` or ``/help [command]``."""
        said = [(names_of(lang).get(f"{entry.name}:", entry.name), entry.required) for entry in self.parameters]
        return " ".join([self.slash_in(lang), *(f"<{name}>" if required else f"[{name}]" for name, required in said)])


def _area(command: app_commands.Command[Any, ..., Any]) -> Tuple[str, int, bool]:
    cog = getattr(command, "binding", None)
    named = getattr(cog, "help_area", None)
    file = (getattr(getattr(command, "callback", None), "__module__", None) or "").rpartition(".")[2]
    readable = file.removesuffix("_commands").replace("_", " ").capitalize() or mark("Other")
    return named or readable, int(getattr(cog, "help_place", LAST_PLACE)), bool(getattr(cog, "help_staff", False))


def _parents(command: app_commands.Command[Any, ..., Any]) -> List[app_commands.Group]:
    found, parent = [], command.parent
    while parent is not None:
        found.append(parent)
        parent = parent.parent
    return found


def _needs(command: app_commands.Command[Any, ..., Any], own: str) -> Tuple[str, ...]:
    """Discord only looks at the rights of the outermost command. Some commands look themselves, see OWN_CHECKS."""
    if not own:
        used = getattr(getattr(command.callback, "__code__", None), "co_names", ())
        own = next((right for check, right in OWN_CHECKS.items() if check in used), "")
    outermost: Any = ([command] + _parents(command))[-1]
    asked = getattr(outermost, "default_permissions", None)
    names = [name for name, value in asked if value] if asked else []
    return tuple(dict.fromkeys([*names, *([own] if own else [])]))


def _parameter(entry: app_commands.Parameter) -> Parameter:
    text = "" if str(entry.description) == "…" else str(entry.description)
    return Parameter(entry.name, text, entry.required, entry.type.name, tuple(str(choice.name) for choice in entry.choices), entry.min_value, entry.max_value)


def _info(command: app_commands.Command[Any, ..., Any]) -> CommandInfo:
    area, area_place, area_staff = _area(command)
    extras = command.extras
    name = command.qualified_name
    chat = tuple(entry for main, others in PREFIX_COMMANDS.items() if SLASH_NAMES.get(main, main) == name for entry in (main, *others))
    return CommandInfo(
        name=name, text=str(command.description), area=area, area_place=area_place, place=extras.get("place", LAST_PLACE),
        parameters=tuple(_parameter(entry) for entry in command.parameters), topic=extras.get("topic"), words=extras.get("words", ""),
        example=extras.get("example", ""), needs=_needs(command, extras.get("needs", "")),
        server_only=any(getattr(entry, "guild_only", False) for entry in (command, *_parents(command))),
        staff=area_staff or bool(extras.get("staff")), chat_names=chat,
    )


def all_commands(tree: Any) -> List[CommandInfo]:
    """Return every command that is loaded right now, the most important areas and commands first."""
    found = [_info(command) for command in tree.walk_commands() if isinstance(command, app_commands.Command)]
    return sorted(found, key=lambda entry: (entry.area_place, entry.area, entry.place, entry.name))


def usable(entries: Iterable[CommandInfo], permissions: Optional[discord.Permissions], in_server: bool) -> List[CommandInfo]:
    """Leave out what this person cannot use here: commands for the team, for servers only, and for other rights."""
    return [
        entry for entry in entries
        if not entry.staff and (in_server or not entry.server_only)
        and (not in_server or permissions is None or permissions.administrator or all(getattr(permissions, name, True) for name in entry.needs))
    ]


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
