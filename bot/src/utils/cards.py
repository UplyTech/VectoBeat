"""Every message of the bot, built with Discord's Components V2.

    await inter.response.send_message(view=card(factory.success("Saved")), ephemeral=True)
    await inter.response.send_message(view=card(embed, HelpView(...)))      # with buttons
    await channel.send(view=plain("One sentence."), silent=True)

``EmbedFactory`` still describes what is on a message: title, text, fields, colour. Here it becomes a
container, never an embed. The buttons stay the views they were, with the same callbacks and IDs.

A message with Components V2 has nothing but components. So an edit always sends the whole message:
``view=None`` would leave nothing over. ``self.closed()`` shows the same text without the buttons.
"""

from __future__ import annotations

import logging
import re
from typing import Any, Dict, List, Optional, Sequence, TypeVar

import discord

from src.configs.settings import CONFIG

logger = logging.getLogger("VectoBeat.Cards")

# Discord counts the text of all components of a message together.
MAX_TEXT = 4000
V = TypeVar("V", bound="CardView")


class CardView(discord.ui.View):
    """Buttons and menus with something to read above them. Base class of all views of the bot."""

    def __init__(self, *, timeout: Optional[float] = 180.0) -> None:
        super().__init__(timeout=timeout)
        # What stands above the buttons. ``embed`` and ``text`` say the same in words, for the tests.
        self.face: List[Dict[str, Any]] = []
        self.embed: Optional[discord.Embed] = None
        self.text: Optional[str] = None

    def has_components_v2(self) -> bool:
        return True

    def to_components(self) -> List[Dict[str, Any]]:
        rows = super().to_components()
        if not self.face:
            return rows
        first = self.face[0]
        if first["type"] == discord.ComponentType.container.value:
            return [{**first, "components": [*first["components"], *rows]}, *self.face[1:]]
        return [*self.face, *rows]

    def closed(self) -> CardView:
        """Return the same message without buttons."""
        bare = CardView(timeout=None)
        bare.face, bare.embed, bare.text = self.face, self.embed, self.text
        bare.stop()
        return bare


def _text(content: str) -> Dict[str, Any]:
    return {"type": discord.ComponentType.text_display.value, "content": content}


def _one_line(text: Optional[str]) -> str:
    return " ".join((text or "").split())


def _shorter(text: str, limit: int) -> str:
    return text if len(text) <= limit else f"{text[: max(0, limit - 2)].rstrip()} …"


def _fields(embed: discord.Embed) -> List[str]:
    """Short values next to each other become one line each, long ones get a heading."""
    lines = []
    for field in embed.fields:
        name, value = _one_line(field.name), (field.value or "").strip("\u200b ")
        if not value:
            lines.append(f"**{name}**")
        elif field.inline and "\n" not in value:
            lines.append(f"**{name}:** {value}")
        else:
            lines.append(f"**{name}**\n{value}")
    return lines


def _container(embed: discord.Embed, files: Sequence[discord.File]) -> Dict[str, Any]:
    theme = CONFIG.theme
    title = _one_line(embed.title)
    # With an address it is the title of a song, written by a stranger. It must not bring a link of its own.
    song = re.sub(r"([\[\]])", r"\\\1", discord.utils.escape_markdown(title))
    head = f"### [{song}]({embed.url})" if title and embed.url else f"### {title}" if title else ""
    # The name and the logo of VectoBeat already stand next to every message.
    author = _one_line(embed.author.name)
    if author and author != theme.author_name:
        head = f"-# {author}\n{head}"
    fields = _fields(embed)
    footer = f"-# {_one_line(embed.footer.text)}" if embed.footer.text else ""
    if embed.timestamp:
        footer = f"{footer} · " if footer else "-# "
        footer += discord.utils.format_dt(embed.timestamp, "f")
    room = MAX_TEXT - len(head) - sum(len(line) + 2 for line in fields) - len(footer) - 10
    if room < 200:
        logger.warning("The message %r is too long, its fields are cut", title)
        fields = [_shorter("\n\n".join(fields), 2500)]
        room = MAX_TEXT - len(head) - len(fields[0]) - len(footer) - 10
    body = _shorter(embed.description or "", room)

    parts: List[Dict[str, Any]] = []
    top = "\n".join(filter(None, (head, body)))
    picture = embed.thumbnail.url if embed.thumbnail.url != theme.thumbnail_url else None
    if top and picture:
        parts.append({"type": discord.ComponentType.section.value, "components": [_text(top)],
                      "accessory": {"type": discord.ComponentType.thumbnail.value, "media": {"url": picture}}})
    elif top:
        parts.append(_text(top))
    if embed.image.url:
        parts.append({"type": discord.ComponentType.media_gallery.value, "items": [{"media": {"url": embed.image.url}}]})
    if fields:
        long = any("\n" in line for line in fields)
        parts.append(_text(("\n\n" if long else "\n").join(fields)))
    # An attachment is only visible if something on the message names it.
    for file in files:
        if embed.image.url != file.uri:
            parts.append({"type": discord.ComponentType.file.value, "file": {"url": file.uri}})
    if footer:
        parts.append(_text(footer))
    box: Dict[str, Any] = {"type": discord.ComponentType.container.value, "components": parts or [_text("\u200b")]}
    if embed.colour is not None:
        box["accent_color"] = embed.colour.value
    return box


def _with(view: Optional[Any]) -> CardView:
    if view is None:
        empty = CardView(timeout=None)
        empty.stop()  # nothing to press, nothing to keep in memory
        return empty
    if not isinstance(view, CardView):
        raise TypeError(f"{type(view).__name__} has to be a CardView")
    return view


def card(embed: discord.Embed, view: Optional[Any] = None, *, files: Sequence[discord.File] = ()) -> Any:
    """Return a message with the look of the bot, and the buttons of ``view`` in it."""
    shown = _with(view)
    shown.face, shown.embed, shown.text = [_container(embed, files)], embed, None
    return shown


def plain(text: str, view: Optional[Any] = None) -> Any:
    """Return a message that is only a sentence."""
    shown = _with(view)
    shown.face, shown.embed, shown.text = [_text(_shorter(str(text), MAX_TEXT) or "\u200b")], None, str(text)
    return shown


def kept(message: Any, view: CardView) -> CardView:
    """Return the text of a message that is already there, with other buttons."""
    if getattr(message, "embeds", None):  # sent before the bot used Components V2
        return card(message.embeds[0], view)
    view.face = [part for part in map(_without_rows, getattr(message, "components", [])) if part]
    if not view.face and getattr(message, "content", None):
        return plain(message.content, view)
    return view


def _without_rows(component: Any) -> Optional[Dict[str, Any]]:
    row = discord.ComponentType.action_row.value
    part = dict(component.to_dict())
    if part.get("type") == row:
        return None
    if "components" in part and part.get("type") == discord.ComponentType.container.value:
        part["components"] = [entry for entry in part["components"] if entry.get("type") != row]
    return part
