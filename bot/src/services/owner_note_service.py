"""One private message to each person who already has the bot, when something big has changed.

``OWNER_NOTE`` is a short name for the occasion, e.g. ``new-look``. Each person gets the message once
for that name, however many servers they own and however often the bot restarts. Servers that joined
after the start of the occasion get nothing: for them nothing has changed.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import discord

from src.configs.settings import CONFIG
from src.services.recap_service import WEBSITE
from src.utils.cards import card
from src.utils.card_view import CardView
from src.utils.i18n import guild_language, mark, t

logger = logging.getLogger("VectoBeat.OwnerNote")

# Discord takes many private messages in a short time for spam.
PAUSE_SECONDS = 20
KEEP_SECONDS = 400 * 86400
TITLE = mark("VectoBeat has a new look")
BODY = mark(
    "Hi! You run **{server}**, and VectoBeat plays the music there. The website and the Control Panel are completely new: "
    "faster to use, in your language, and made for phones too. Your settings and playlists are all still there.\n\n"
    "The first time you open it, a short tour shows you where everything is."
)
FOOTER = mark("This is the only message about it. Nobody else on your server gets one.")
BUTTON = mark("Open the Control Panel")


def occasion() -> str:
    name = os.getenv("OWNER_NOTE", "").strip().lower()
    return name if re.fullmatch(r"[a-z0-9-]{1,40}", name) else ""


class OwnerNote:
    def __init__(self, bot: Any, pause: float = PAUSE_SECONDS) -> None:
        self.bot = bot
        self.pause = pause
        self._task: Optional[asyncio.Task[None]] = None

    @property
    def _redis(self) -> Any:
        return self.bot.playlist_service._redis

    async def start(self) -> None:
        if occasion() and self._task is None:
            self._task = asyncio.create_task(self._run())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)
            self._task = None

    async def _run(self) -> None:
        await self.bot.wait_until_ready()
        try:
            await self.send_all(occasion())
        except asyncio.CancelledError:
            raise
        except Exception:  # e.g. Redis away: the next start goes on where this one stopped
            logger.exception("The message to the owners stopped")

    async def _since(self, name: str) -> datetime:
        """When the occasion began, the same after every restart."""
        key = f"owner-note:{name}:since"
        await self._redis.set(key, datetime.now(timezone.utc).isoformat(), nx=True, ex=KEEP_SECONDS)
        stored = await self._redis.get(key)
        return datetime.fromisoformat(stored.decode() if isinstance(stored, bytes) else stored)

    def _owners(self, since: datetime) -> Dict[int, Any]:
        """The largest server of each owner."""
        found: Dict[int, Any] = {}
        guilds: List[Any] = sorted(self.bot.guilds, key=lambda guild: guild.member_count or 0, reverse=True)
        for guild in guilds:
            joined = guild.me.joined_at if guild.me else None
            if guild.owner_id and joined and joined < since:
                found.setdefault(guild.owner_id, guild)
        return found

    async def send_all(self, name: str) -> int:
        sent = 0
        for owner_id, guild in self._owners(await self._since(name)).items():
            # Noted before sending: with a crash in between somebody gets none, but never two.
            if not await self._redis.set(f"owner-note:{name}:{owner_id}", "1", nx=True, ex=KEEP_SECONDS):
                continue
            sent += await self._send(owner_id, guild)
            await asyncio.sleep(self.pause)
        logger.info("Told %s owners about %s", sent, name)
        return sent

    async def _send(self, owner_id: int, guild: Any) -> int:
        lang = guild_language(self.bot, guild)
        embed = discord.Embed(title=t(TITLE, lang), description=t(BODY, lang, server=discord.utils.escape_markdown(guild.name)), colour=CONFIG.theme.color_primary)
        embed.set_footer(text=t(FOOTER, lang))
        view = CardView(timeout=None)
        view.add_item(discord.ui.Button(label=t(BUTTON, lang), url=f"{WEBSITE}/control-panel?guild={guild.id}"))
        try:
            person = self.bot.get_user(owner_id) or await self.bot.fetch_user(owner_id)
            await person.send(view=card(embed, view))
            return 1
        except discord.HTTPException:  # private messages closed, or the account is gone
            return 0
