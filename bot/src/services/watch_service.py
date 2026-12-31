"""What the team has to know at once: the same failure on many servers, and a website that is away.

The website cannot report its own absence, so the bot writes to the Discord channel of the team
itself. For failures it only counts on how many servers they happened, not on which.
"""

from __future__ import annotations

import asyncio
import logging
import os
import re
import time
from typing import Any, Callable, Dict, Optional

import aiohttp

from src.utils.i18n import mark, t

logger = logging.getLogger("VectoBeat.Watch")

EVERY_SECONDS = 60
MISSES = 3
SERVERS = 5
WINDOW_SECONDS = 1800
QUIET_SECONDS = 3600
WEBHOOK = re.compile(r"https://(?:(?:ptb|canary)\.)?discord(?:app)?\.com/api/webhooks/\d+/[\w-]+")
AWAY = mark("The website has not answered the bot for three minutes")
BACK = mark("The website is back")


class Watch:
    def __init__(self, bot: Any, webhook: Optional[str] = None, clock: Callable[[], float] = time.monotonic) -> None:
        self.bot = bot
        self._given = webhook
        self.webhook = self._address()
        self._clock = clock
        self._failed: Dict[int, float] = {}
        self._reported: Optional[float] = None
        self._missed = 0
        self._task: Optional[asyncio.Task[None]] = None
        self._session: Optional[aiohttp.ClientSession] = None

    def _address(self) -> str:
        address = (self._given if self._given is not None else os.getenv("TEAM_ALERT_WEBHOOK", "")).strip()
        return address if WEBHOOK.fullmatch(address) else ""

    async def renew(self) -> None:
        """Take over a new address from the Control Panel."""
        self.webhook = self._address()
        if self.webhook:
            await self.start()
        else:
            await self.close()

    async def start(self) -> None:
        if self.webhook and not self._task and self.bot.community.api.enabled and self.bot.community.api.base_url:
            self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=15))
            self._task = asyncio.create_task(self._loop())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            self._task = None
        if self._session:
            await self._session.close()
            self._session = None

    # ------------------------------------------------------------------ failures
    async def failed(self, guild_id: int) -> None:
        """A song broke off on this server and could not be replaced."""
        now = self._clock()
        self._failed[guild_id] = now
        self._failed = {guild: at for guild, at in self._failed.items() if now - at < WINDOW_SECONDS}
        if len(self._failed) >= SERVERS and (self._reported is None or now - self._reported >= QUIET_SECONDS):
            self._reported = now
            await self.bot.community.ask("many-failures", servers=len(self._failed))

    # ------------------------------------------------------------------ website
    async def website_answers(self) -> bool:
        assert self._session is not None
        try:
            async with self._session.get(f"{self.bot.community.api.base_url.rstrip('/')}/api/status-summary") as answer:
                return answer.status < 500
        except (aiohttp.ClientError, asyncio.TimeoutError):
            return False

    async def look(self) -> None:
        if await self.website_answers():
            if self._missed >= MISSES:
                await self.post(BACK)
            self._missed = 0
            return
        self._missed += 1
        if self._missed == MISSES:
            await self.post(AWAY)

    async def post(self, text: str) -> None:
        assert self._session is not None
        language = "en" if os.getenv("TEAM_ALERT_LANGUAGE", "").strip() == "en" else "de"
        try:
            async with self._session.post(self.webhook, json={"embeds": [{"title": t(text, language), "color": 0xFF8A1E}], "allowed_mentions": {"parse": []}}) as answer:
                if answer.status >= 400:
                    logger.warning("The team channel refused an alarm: %s", answer.status)
        except (aiohttp.ClientError, asyncio.TimeoutError) as exc:
            logger.warning("The team channel did not take an alarm: %s", type(exc).__name__)

    async def _loop(self) -> None:
        await self.bot.wait_until_ready()
        while True:
            await asyncio.sleep(EVERY_SECONDS)
            try:
                # Of several processes only the one with our own server looks.
                if self.bot.community.home:
                    await self.look()
            except Exception:
                logger.exception("Looking after the website failed")
