"""What the player message says."""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional, Tuple

import discord

from src.utils.embeds import EmbedFactory
from src.utils.i18n import t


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
