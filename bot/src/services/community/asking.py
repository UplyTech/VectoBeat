"""Asks the website what is new."""

from __future__ import annotations

import asyncio
from typing import Any, Awaitable, Dict, Optional

import aiohttp

from src.services.community.common import POLL_SECONDS, PROGRESS_EVERY, logger
from src.utils.part import Part


class CommunityLink(Part):
    """Asks the website what is new."""

    def _later(self, work: Awaitable[Any]) -> None:
        task = asyncio.ensure_future(work)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)

    @property
    def home(self) -> Any:
        return self.bot.get_guild(self.config.guild_id) if self.config.guild_id else None

    async def ask(self, action: str, **data: Any) -> Optional[Dict[str, Any]]:
        """Send something to the website. None means that it did not work."""
        if not self._session:
            return None
        headers = {"Authorization": f"Bearer {self.api.api_key}"} if self.api.api_key else {}
        url = f"{self.api.base_url.rstrip('/')}/api/bot/community"
        try:
            async with self._session.post(url, json={"action": action, **data}, headers=headers) as answer:
                body = await answer.json(content_type=None)
                if answer.status < 400 and isinstance(body, dict):
                    return body
                logger.warning("The website refused %s: %s %s", action, answer.status, (body or {}).get("error") if isinstance(body, dict) else "")
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as exc:
            logger.warning("The website did not answer %s: %r", action, exc)
        return None

    async def _loop(self) -> None:
        await self.bot.wait_until_ready()
        turn = 0
        while True:
            await asyncio.sleep(POLL_SECONDS)
            turn += 1
            try:
                # Only the process that serves our own server does the errands.
                if self.home:
                    await self.poll()
                if turn % PROGRESS_EVERY == 0:
                    await self.report_progress()
            except Exception:
                logger.exception("Community work failed")

    # ------------------------------------------------------------------ errands
    async def poll(self) -> None:
        answer = await self.ask("poll")
        if not answer:
            return
        for errand in answer.get("errands") or []:
            work = self._errands.get(errand.get("kind"))
            try:
                message_id = await work(self.home, errand["data"]) if work else None
            except Exception as exc:
                # It comes again later, a few times. The others must not wait for it.
                logger.warning("Errand %s failed: %r", errand.get("kind"), exc)
                continue
            await self.ask("done", id=errand["id"], messageId=str(message_id or ""))
        for party in answer.get("parties") or []:
            if party["id"] not in self._parties:
                self._parties.add(party["id"])
                self._later(self._party(party))
