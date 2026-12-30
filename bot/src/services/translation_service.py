"""Texts that volunteers translated on /translate and the team accepted (docs/translations.md).

They lie over ``src/locales`` until the next version contains them. Without the website the files are enough.
"""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Optional

from src.utils.i18n import lay_over

logger = logging.getLogger("VectoBeat.Translations")

EVERY_SECONDS = 3600


class TranslationService:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._task: Optional[asyncio.Task[None]] = None

    async def start(self) -> None:
        if not self._task:
            self._task = asyncio.create_task(self._loop())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            self._task = None

    async def refresh(self) -> None:
        answer = await self.bot.community.ask("translations")
        languages = (answer or {}).get("languages")
        if isinstance(languages, dict):
            lay_over(languages)

    async def _loop(self) -> None:
        while True:
            try:
                await self.refresh()
            except Exception:
                logger.exception("Accepted translations could not be loaded")
            await asyncio.sleep(EVERY_SECONDS)
