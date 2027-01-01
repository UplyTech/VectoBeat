"""One way to Redis for the whole bot.

* Every key lies under ``vectobeat:``, so that several programs can share a Redis and a user of its own
  can be limited to that. The rest of the bot keeps writing the short names.
* What must not get lost (playlists, schedule, rules and options of a server) is also kept in the
  database of the website. A shared Redis may throw keys away when it runs out of memory. Then the key is
  fetched again before it is used, and never answered with "is not there".

Personal data (favorites, own greeting, statistics) stays in Redis only.
"""

from __future__ import annotations

import asyncio
from typing import Any, List, Optional, Set, Tuple

import aiohttp
import redis.asyncio as redis
from redis import RedisError

from src.configs.sections.services import ControlPanelAPIConfig
from src.services.store.client import Storage
from src.services.store.common import AT_ONCE, logger
from src.services.store.names import PREFIX, _REMOVES, _WRITES, is_kept, keys_of
from src.services.store.sending import RecordSending

# ------------------------------------------------------------------ the second copy
SEND_SECONDS = 2.0
RETRY_SECONDS = 30.0

class Records(RecordSending):
    """Keeps the copy in the database of the website up to date, and brings a lost key back."""

    def __init__(self, storage: Storage, api: ControlPanelAPIConfig) -> None:
        self.storage, self.api = storage, api
        # Keys that the website has. Only these can be missing in Redis by mistake.
        self.known: Set[str] = set()
        self._dirty: Set[str] = set()
        # Those of them that were deleted on purpose.
        self._deleted: Set[str] = set()
        self._ready = False
        self._session: Optional[aiohttp.ClientSession] = None
        self._task: Optional[asyncio.Task[None]] = None
        self._restoring = asyncio.Lock()
        self._wake = asyncio.Event()

    @property
    def enabled(self) -> bool:
        return bool(self.api.enabled and self.api.base_url and (self.api.api_key or "").strip())

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        if not self.enabled or self._task:
            return
        self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=20), headers={"Authorization": f"Bearer {self.api.api_key}"})
        self.storage.records = self
        try:
            await self.compare()
        except (aiohttp.ClientError, asyncio.TimeoutError, RedisError, ValueError) as exc:
            logger.warning("The copy of playlists and settings cannot be reached yet: %s", type(exc).__name__)
        self._task = asyncio.create_task(self._loop())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            self._task = None
            try:
                await asyncio.wait_for(self.send(), 10)
            except Exception as exc:
                logger.warning("The last changes were not copied, the next start does it: %s", type(exc).__name__)
        if self._session:
            await self._session.close()
            self._session = None
        self.storage.records = None

    async def _loop(self) -> None:
        while True:
            await self._wake.wait()
            await asyncio.sleep(SEND_SECONDS)
            self._wake.clear()
            try:
                if not self._ready:
                    await self.compare()
                await self.send()
            except (aiohttp.ClientError, asyncio.TimeoutError, RedisError, ValueError) as exc:
                logger.warning("Playlists and settings not copied, trying again: %s", type(exc).__name__)
                await asyncio.sleep(RETRY_SECONDS)
                self._wake.set()

    # ------------------------------------------------------------------ called by the storage
    def done(self, args: Tuple[Any, ...]) -> None:
        """Remember what a command has changed."""
        command = str(args[0]).upper()
        keys = {key for key in keys_of(args) if is_kept(key)} if command in _WRITES else set()
        if not keys:
            return
        self._dirty |= keys
        self._deleted = self._deleted | keys if command in _REMOVES else self._deleted - keys
        self._wake.set()

    async def present(self, keys: Tuple[str, ...]) -> None:
        """Bring back what the website has and Redis has lost. If that fails, the command fails too, instead of writing over it."""
        wanted = [key for key in keys if key in self.known and key not in self._dirty]
        if not wanted:
            return
        lost = [key for key in wanted if not await redis.Redis.execute_command(self.storage, "EXISTS", f"{PREFIX}{key}")]
        if not lost:
            return
        async with self._restoring:
            try:
                await self._restore(lost)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as exc:
                raise RedisError(f"A lost key could not be fetched again: {type(exc).__name__}") from exc
        logger.warning("Redis has lost %s keys, they are back from the database. Its memory may be too small.", len(lost))

    async def _restore(self, keys: List[str]) -> None:
        for start in range(0, len(keys), AT_ONCE):
            part = keys[start:start + AT_ONCE]
            found = (await self._ask("POST", {"read": part})).get("records", [])
            for record in found:
                await self._write(record["key"], record["kind"], record["value"])
            # Deleted there by somebody else: then it is really gone.
            self.known -= set(part) - {record["key"] for record in found}
