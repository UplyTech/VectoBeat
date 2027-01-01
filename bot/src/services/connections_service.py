"""Tells the website about songs, for people and servers that have connected something there.

Last.fm and ListenBrainz want to know what somebody has heard, Twitch what is playing, and some phones that
the own song is next or an evening begins. The keys stay on the website. It names the accounts that want
something, and only for those anything is sent. Nobody else's ID or song leaves the bot.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Dict, FrozenSet, List, Optional, Set

import aiohttp

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.connections.sending import Scrobbling

logger = logging.getLogger("VectoBeat.Connections")
ASK_SECONDS = 120.0
SEND_SECONDS = 5.0
OUTBOX = 200
AT_ONCE = 100

class Connections(Scrobbling):
    def __init__(self, bot: Any, api: ControlPanelAPIConfig) -> None:
        self.bot = bot
        self.api = api
        self._session: Optional[aiohttp.ClientSession] = None
        self._tasks: Set[asyncio.Task[Any]] = set()
        self._listening: Dict[Any, asyncio.Task[None]] = {}
        self._outbox: List[Dict[str, Any]] = []
        self.listeners: FrozenSet[int] = frozenset()
        self.next: FrozenSet[int] = frozenset()
        self.twitch: FrozenSet[int] = frozenset()
        self.evenings: FrozenSet[int] = frozenset()

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        if not self.api.enabled or not self.api.base_url or self._session:
            return
        self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=max(5, self.api.timeout_seconds)))
        if client := getattr(self.bot, "lavalink", None):
            client.add_event_hooks(self)
        self._keep(self._loop())

    async def close(self) -> None:
        for task in [*self._tasks, *self._listening.values()]:
            task.cancel()
        if self._session:
            await self._session.close()
            self._session = None

    def _keep(self, work: Any) -> asyncio.Task[Any]:
        task = asyncio.ensure_future(work)
        self._tasks.add(task)
        task.add_done_callback(self._tasks.discard)
        return task

    async def _loop(self) -> None:
        asked = float("-inf")
        while True:
            try:
                if time.monotonic() - asked >= ASK_SECONDS:
                    asked = time.monotonic()
                    await self.refresh()
                await self.flush()
            except Exception:
                logger.exception("Talking to the website about connections failed")
            await asyncio.sleep(SEND_SECONDS)

    # ------------------------------------------------------------------ the website
    async def _request(self, method: str, body: Optional[Dict[str, Any]] = None) -> Optional[Dict[str, Any]]:
        """Return the answer, or None if there was none."""
        if not self._session:
            return None
        headers = {"Authorization": f"Bearer {self.api.api_key}"} if self.api.api_key else {}
        url = f"{str(self.api.base_url).rstrip('/')}/api/bot/connections"
        try:
            async with self._session.request(method, url, json=body, headers=headers) as answer:
                result = await answer.json(content_type=None)
                if answer.status < 400 and isinstance(result, dict):
                    return result
                logger.debug("The website refused connections: %s", answer.status)
        except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as exc:
            logger.debug("The website did not answer about connections: %r", exc)
        return None

    async def refresh(self) -> None:
        """Ask who wants something. Without an answer the last list stays."""
        answer = await self._request("GET")
        if answer is None:
            return
        for name in ("listeners", "next", "twitch", "evenings"):
            setattr(self, name, frozenset(int(entry) for entry in answer.get(name) or [] if str(entry).isdigit()))

    async def flush(self) -> None:
        batch = self._outbox[:AT_ONCE]
        if batch and await self._request("POST", {"events": batch}) is not None:
            del self._outbox[: len(batch)]

    def _send(self, kind: str, **data: Any) -> None:
        self._outbox.append({"kind": kind, **data})
        del self._outbox[:-OUTBOX]  # the website was away for long, old news help nobody
