"""The player as a message: cover, progress, next songs and buttons.

The buttons have fixed IDs. ``player_events.py`` registers ``PlayerControls`` once, and that answers for
every player message, also those from before a restart. Each button runs the command of the same
name, so the same rules apply.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any, List, Optional, Tuple

import discord

from src.services import seats
from src.utils.cards import CardView, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, mark, t
from src.utils.replies import short_answer
from src.utils.tone import say

VOLUME_STEP = 10
# ID, emoji, label, row
BUTTONS: Tuple[Tuple[str, str, Optional[str], int], ...] = (
    ("pause", "⏯️", None, 0), ("skip", "⏭️", None, 0), ("stop", "⏹️", None, 0), ("quieter", "🔉", None, 0), ("louder", "🔊", None, 0),
    ("queue", "📜", mark("Queue"), 1), ("lyrics", "🎤", mark("Lyrics"), 1), ("heart", "❤️", None, 1),
)


@dataclass(frozen=True)
class Card:
    """What is on the message. Two equal cards need no update."""

    title: str
    author: str
    uri: Optional[str]
    cover: Optional[str]
    progress: str
    paused: bool
    volume: int
    upcoming: Tuple[str, ...]
    more: int
    requester: Optional[str]
    avatar: Optional[str]
    credit: Optional[str]
    accent: int
    lang: str


def _plain(text: str) -> str:
    return discord.utils.escape_markdown(text).replace("[", "\\[").replace("]", "\\]")


def _is_link(url: Optional[str]) -> bool:
    return bool(url and url.startswith(("https://", "http://")))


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


def _upcoming(card: Card) -> List[str]:
    lines = [f"`{place}` {_plain(entry)[:200]}" for place, entry in enumerate(card.upcoming, 1)]
    if card.more:
        lines.append(t("… and {count} more", card.lang, count=card.more))
    return lines or [t("The queue is empty.", card.lang)]


def card_embed(guild_id: int, card: Card) -> discord.Embed:
    """The same as an embed, for when Discord refuses the layout."""
    lang = card.lang
    embed = EmbedFactory(guild_id, lang).primary(card.title[:256], f"{_plain(card.author)}\n{card.progress}")
    if _is_link(card.uri):
        embed.url = card.uri
    if card.requester:
        embed.add_field(name=t("Requested by", lang), value=card.requester, inline=True)
    embed.add_field(name=t("Volume", lang), value=f"`{card.volume}%`", inline=True)
    if card.paused:
        embed.add_field(name=t("Status", lang), value=t("⏸️ Paused", lang), inline=True)
    embed.add_field(name=t("Up next", lang), value="\n".join(_upcoming(card)), inline=False)
    if card.credit:
        embed.add_field(name=t("For the description of your stream", lang), value=card.credit[:1000], inline=False)
    if _is_link(card.cover):
        embed.set_thumbnail(url=card.cover)
    return embed


async def press(bot: Any, inter: Any, action: str) -> None:
    """Run the command behind a button."""
    if inter.guild is None:
        return
    player = bot.lavalink.player_manager.get(inter.guild.id)
    controls = bot.get_cog("MusicControls")
    if action == "pause":
        command = controls.resume if player and player.paused else controls.pause
        await command.callback(controls, inter)
    elif action in ("skip", "stop"):
        await getattr(controls, action).callback(controls, inter)
    elif action in ("quieter", "louder"):
        step = VOLUME_STEP if action == "louder" else -VOLUME_STEP
        level = max(0, min(200, int(player.volume if player else 100) + step))
        await controls.volume.callback(controls, inter, level)
    elif action == "queue":
        cog = bot.get_cog("QueueCommands")
        await cog.queue.callback(cog, inter)
    elif action == "lyrics":
        await bot.get_cog("PrefixEvents").lyrics(inter, private=True)
    elif action == "heart":
        await _heart(bot, inter, player)
    bot.session.changed(inter.guild.id)


async def _heart(bot: Any, inter: Any, player: Any) -> None:
    """Save the current song for this person, or take it out again. Only the person sees the answer."""
    if player is None or player.current is None or player.fetch("quiz"):
        await short_answer(inter, "Nothing is playing right now.")
        return
    lang = language_for(inter)
    result = await bot.favorites.toggle(inter.user.id, player.current)
    if result == "added":
        text = say(bot, inter.guild.id, "Saved to your favorites.", lang)
    elif result == "removed":
        text = t("Removed from your favorites.", lang)
    else:
        text = t("Your favorites are full. `/favorites remove` makes room.", lang)
    await inter.response.send_message(view=plain(text), ephemeral=True)
