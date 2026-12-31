"""The lyrics in one message that moves along with the song. The lines and their times come from LRCLIB."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict, List, Optional

import discord

from src.configs.settings import CONFIG
from src.services import seats
from src.services.lyrics_service import LyricsService
from src.utils.cards import card
from src.utils.i18n import t

# Discord allows about five changes in five seconds per channel, and the player message needs some as well.
GAP_SECONDS = 2.0
WAIT_SECONDS = 5.0
# A change takes a moment to arrive, so the next line is shown a little early.
LEAD_MS = 500
NEXT_LINES = 3
QUIET = discord.AllowedMentions.none()

logger = logging.getLogger("VectoBeat.Karaoke")


def _plain(text: str) -> str:
    return discord.utils.escape_markdown(text.strip())


def lines_text(lines: List[Any], position: int, _lang: str) -> str:
    """Return the line that is sung now in large letters, with the one before and the next three."""
    if not lines:
        return ""
    if position + LEAD_MS < lines[0]["timestamp"]:
        return "\n".join(["## 🎵", *(_plain(line["text"]) for line in lines[:NEXT_LINES])])
    now = LyricsService._line_index(lines, position)
    shown = [f"-# {_plain(lines[now - 1]['text'])}"] if now else []
    shown.append(f"## {_plain(lines[now]['text'])}")
    return "\n".join([*shown, *(_plain(line["text"]) for line in lines[now + 1 : now + 1 + NEXT_LINES])])


def wait_until_next(lines: List[Any], position: int) -> float:
    """Return the seconds until another line is sung, but never less than Discord allows."""
    following = next((line["timestamp"] for line in lines if line["timestamp"] > position + LEAD_MS), None)
    if following is None:
        return WAIT_SECONDS
    return max(GAP_SECONDS, (following - LEAD_MS - position) / 1000)


class Karaoke:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._tasks: Dict[Any, asyncio.Task[None]] = {}

    async def _lines(self, player: Any) -> Optional[Dict[str, Any]]:
        track = player.current
        found = await self.bot.lyrics_service.fetch(title=track.title, artist=track.author, duration_ms=int(track.duration or 0) or None)
        return found if found and found.get("lines") else None

    async def start(self, player: Any, channel: Any, lang: str) -> bool:
        """Begin with the current song. Returns False if it has no lyrics or the channel cannot be used."""
        found = await self._lines(player)
        if found is None:
            return False
        try:
            message = await channel.send(view=card(self._embed(player, found, lang)), silent=True, allowed_mentions=QUIET)
        except discord.HTTPException as exc:
            logger.warning("Karaoke not started in guild %s: %s", player.guild_id, exc)
            return False
        place = channel.get_partial_message(message.id)
        self._tasks[seats.place(player.guild_id)] = asyncio.create_task(self._run(player, place, player.current, found, lang))
        return True

    async def stop(self, guild_id: int) -> bool:
        """End it. Returns whether it was running."""
        task = self._tasks.pop(seats.place(guild_id), None)
        if task is None or task.done():
            return False
        task.cancel()
        return True

    def close(self) -> None:
        for task in self._tasks.values():
            task.cancel()
        self._tasks.clear()

    @staticmethod
    def _embed(player: Any, found: Optional[Dict[str, Any]], lang: str) -> discord.Embed:
        track = player.current
        text = lines_text(found["lines"], int(player.position or 0), lang) if found else t("I found no lyrics with times for this song.", lang)
        embed = discord.Embed(title=f"🎤 {track.title}"[:256], description=text[:4000], url=found.get("provider_url") if found else None, colour=CONFIG.theme.color_primary)
        embed.set_footer(text="LRCLIB")
        return embed

    async def _run(self, player: Any, message: Any, track: Any, found: Optional[Dict[str, Any]], lang: str) -> None:
        shown = self._embed(player, found, lang).to_dict()
        try:
            while True:
                position = int(player.position or 0)
                await asyncio.sleep(wait_until_next(found["lines"], position) if found and not player.paused else WAIT_SECONDS)
                if player.current is None or player.fetch("quiz"):
                    return
                if player.current is not track:
                    track, found = player.current, await self._lines(player)
                embed = self._embed(player, found, lang)
                if embed.to_dict() != shown:
                    shown = embed.to_dict()
                    await message.edit(view=card(embed))
        except discord.HTTPException as exc:
            logger.debug("Karaoke message is gone: %s", exc)
        except Exception:
            logger.exception("Karaoke ended in guild %s", player.guild_id)
        finally:
            try:
                await message.delete()
            except discord.HTTPException:
                pass
