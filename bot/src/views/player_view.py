"""The player as a message: cover, progress, next songs and buttons.

The buttons have fixed IDs. ``player_events.py`` registers ``PlayerControls`` once, and that answers for
every player message, also those from before a restart. Each button runs the command of the same
name, so the same rules apply.
"""

from __future__ import annotations

from typing import Any, Optional

import discord

from src.services import seats
from src.utils.card_view import CardView
from src.utils.i18n import t
from src.views.player_buttons import BUTTONS, press
from src.views.player_card import Card, _is_link, _plain, _upcoming


class ControlButton(discord.ui.Button[Any]):
    def __init__(self, bot: Any, name: str, emoji: str, label: Optional[str], row: Optional[int], lang: str) -> None:
        style = discord.ButtonStyle.danger if name == "stop" else discord.ButtonStyle.secondary
        super().__init__(custom_id=f"vb:player:{name}", emoji=emoji, label=t(label, lang) if label else None, style=style, row=row)
        self.bot = bot
        self.action = name

    async def callback(self, interaction: Any) -> None:
        await press(self.bot, interaction, self.action)


class PlayerControls(CardView):
    """The buttons on their own: below the embed, and registered once for all messages."""

    def __init__(self, bot: Any, lang: str) -> None:
        super().__init__(timeout=None)
        for name, emoji, label, row in BUTTONS:
            self.add_item(ControlButton(bot, name, emoji, label, row, lang))
        self.bot = bot

    async def interaction_check(self, interaction: Any, /) -> bool:
        await seats.choose_by_message(self.bot, interaction)
        return True


class PlayerView(discord.ui.LayoutView):
    """The player with Components V2. ``over`` leaves out the buttons and the progress."""

    def __init__(self, bot: Any, card: Card, *, over: bool = False) -> None:
        super().__init__(timeout=None)
        lang = card.lang
        box: discord.ui.Container[Any] = discord.ui.Container(accent_colour=card.accent)
        if _is_link(card.cover):
            box.add_item(discord.ui.MediaGallery(discord.MediaGalleryItem(str(card.cover))))
        name = f"[{_plain(card.title)[:300]}]({card.uri})" if _is_link(card.uri) else _plain(card.title)[:300]
        lines = [f"### {name}", _plain(card.author)[:200]]
        if not over:
            state = t("⏸️ Paused", lang) if card.paused else f"🔊 {card.volume}%"
            lines += [card.progress, f"-# {state}"]
        box.add_item(discord.ui.TextDisplay("\n".join(filter(None, lines))))
        if card.requester:
            asked = discord.ui.TextDisplay(f"-# {t('Requested by', lang)}\n**{_plain(card.requester)}**")
            if _is_link(card.avatar):
                box.add_item(discord.ui.Section(asked, accessory=discord.ui.Thumbnail(str(card.avatar), description=card.requester[:200])))
            else:
                box.add_item(asked)
        if card.credit and not over:
            box.add_item(discord.ui.TextDisplay(f"-# {t('For the description of your stream', lang)}\n```\n{card.credit[:600].replace('`', '')}\n```"))
        if not over:
            box.add_item(discord.ui.Separator())
            box.add_item(discord.ui.TextDisplay("\n".join([f"**{t('Up next', lang)}**", *_upcoming(card)])))
            for row in (0, 1):
                buttons = [ControlButton(bot, key, emoji, label, None, lang) for key, emoji, label, place in BUTTONS if place == row]
                box.add_item(discord.ui.ActionRow(*buttons))
        self.add_item(box)
        self.stop()  # nothing to keep in memory, the registered PlayerControls answer


class IdleView(discord.ui.LayoutView):
    """What the music channel shows while nothing plays."""

    def __init__(self, lang: str) -> None:
        super().__init__(timeout=None)
        text = t("Write the name of a song here, or paste a link. I'll play it in your voice channel.", lang)
        self.add_item(discord.ui.Container(discord.ui.TextDisplay(f"### 🎵 {t('What do you want to hear?', lang)}\n{text}")))
        self.stop()
