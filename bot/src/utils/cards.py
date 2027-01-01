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

from typing import Any, Dict, Optional, Sequence

import discord

from src.utils.card_view import CardView, MAX_TEXT, _container, _shorter, _text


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
