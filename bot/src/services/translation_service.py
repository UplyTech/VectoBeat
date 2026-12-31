"""Texts that volunteers translated on the website and the team accepted (docs/translations.md).

They lie over ``src/locales`` until the next version contains them. Without the website the files are enough.
The website also says which languages everybody can use.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Optional

from src.utils.i18n import lay_over
from src.utils.prefix import refresh_names

logger = logging.getLogger("VectoBeat.Translations")

# When the team accepts something, the website also sends an errand (community_service.py), so it is there within a minute.
EVERY_SECONDS = 600


class TranslationService:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._task: Optional[asyncio.Task[None]] = None
        self._mark = ""
        self._asked = asyncio.Event()

    async def start(self) -> None:
        if not self._task:
            self._task = asyncio.create_task(self._loop())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            self._task = None

    async def first(self, seconds: float) -> None:
        """Wait for the first answer, so that the commands are not registered twice at every start."""
        try:
            await asyncio.wait_for(self._asked.wait(), seconds)
        except asyncio.TimeoutError:
            logger.info("The website has not sent its translations yet, the files are used until it does")

    async def refresh(self) -> None:
        answer = await self.bot.community.ask("translations", mark=self._mark) or {}
        languages = answer.get("languages")
        if not isinstance(languages, dict):  # away, or nothing new
            return
        online = answer.get("online")
        lay_over(languages, online if isinstance(online, dict) else None)
        refresh_names()
        self._mark = str(answer.get("mark") or "")
        changed = getattr(self.bot, "texts_changed", None)
        if changed:
            await changed()

    async def _loop(self) -> None:
        while True:
            try:
                await self.refresh()
            except Exception:
                logger.exception("Accepted translations could not be loaded")
            self._asked.set()
            await asyncio.sleep(EVERY_SECONDS)
