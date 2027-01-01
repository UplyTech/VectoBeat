"""Sends kept entries to the database of the website."""

from __future__ import annotations

import json
from typing import Any, Dict, Optional, Set, Tuple

import redis.asyncio as redis

from src.services.store.common import AT_ONCE, LARGEST_BATCH, PATH, logger
from src.services.store.names import KEPT, PREFIX, digest
from src.utils.part import Part


class RecordSending(Part):
    """Sends kept entries to the database of the website."""

    # ------------------------------------------------------------------ website
    async def _ask(self, method: str, body: Optional[Dict[str, Any]] = None, **query: str) -> Dict[str, Any]:
        assert self._session is not None
        async with self._session.request(method, f"{self.api.base_url.rstrip('/')}{PATH}", params=query, json=body, allow_redirects=False) as answer:
            if answer.status != 200:
                raise ValueError(f"status {answer.status}")
            content = await answer.json()
            if not isinstance(content, dict):
                raise ValueError("unexpected answer")
            return content

    async def _write(self, key: str, kind: str, value: str) -> None:
        name = f"{PREFIX}{key}"
        run = redis.Redis.execute_command
        if kind == "hash":
            for field, content in json.loads(value).items():
                await run(self.storage, "HSETNX", name, field, content)
        else:
            await run(self.storage, "SET", name, value, "NX")

    async def _read(self, key: str) -> Optional[Tuple[str, str]]:
        """Return kind and content as they are stored on the website."""
        name = f"{PREFIX}{key}"
        run = redis.Redis.execute_command
        kind = str(await run(self.storage, "TYPE", name))
        if kind == "string":
            value = await run(self.storage, "GET", name)
            return ("string", str(value)) if value is not None else None
        if kind == "hash":
            fields = await run(self.storage, "HGETALL", name)
            return ("hash", json.dumps(dict(sorted(fields.items())), ensure_ascii=False)) if fields else None
        return None

    async def compare(self) -> None:
        """Once per start: what is missing here comes back, what is newer here goes over."""
        there: Dict[str, str] = {}
        after = ""
        while True:
            page = await self._ask("GET", after=after) if after else await self._ask("GET")
            there.update({str(key): str(mark) for key, mark in page["index"]})
            after = str(page.get("next") or "")
            if not after:
                break
        here: Set[str] = set()
        for prefix in KEPT:
            cursor: Any = "0"
            while cursor != 0:
                cursor, found = await redis.Redis.execute_command(self.storage, "SCAN", cursor, "MATCH", f"{PREFIX}{prefix}*", "COUNT", 500)
                here.update(str(key).removeprefix(PREFIX) for key in found)
        lost = [key for key in there if key not in here and key not in self._dirty]
        await self._restore(lost)
        # Changed before the website could be asked: fields that Redis had lost by then come back.
        await self._restore([key for key in self._dirty if key in there and key in here and key.startswith("panel:")])
        for key in here:
            entry = await self._read(key)
            if entry and there.get(key) != digest(entry[1]):
                self._dirty.add(key)
        self.known = set(there)
        self._ready = True
        if lost:
            logger.info("Brought back %s playlists and settings from the database.", len(lost))
        if self._dirty:
            self._wake.set()

    async def send(self) -> None:
        while self._ready and self._dirty:
            batch: Dict[str, Optional[Tuple[str, str]]] = {}
            size = 0
            for key in sorted(self._dirty)[:AT_ONCE]:
                entry = await self._read(key)
                if entry is None and key not in self._deleted:
                    # Lost in the seconds since it was written. The older copy is better than none.
                    self._dirty.discard(key)
                    continue
                if batch and size + len(entry[1] if entry else "") > LARGEST_BATCH:
                    break
                batch[key] = entry
                size += len(entry[1]) if entry else 0
            if not batch:
                continue
            # Whatever changes from here on is sent with the next round.
            self._dirty -= set(batch)
            self._deleted -= set(batch)
            try:
                await self._ask("POST", {"write": [{"key": key, "kind": entry[0], "value": entry[1]} if entry else {"key": key, "value": None} for key, entry in batch.items()]})
            except BaseException:
                self._dirty |= set(batch)
                self._deleted |= {key for key, entry in batch.items() if entry is None}
                raise
            self.known |= {key for key, entry in batch.items() if entry}
            self.known -= {key for key, entry in batch.items() if not entry}
