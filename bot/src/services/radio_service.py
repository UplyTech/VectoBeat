"""Radio stations from the public list of the Radio Browser community (https://www.radio-browser.info).

Only the typed text is sent there, nothing about the person or the server. The data is public domain.
"""

from __future__ import annotations

import asyncio
import ipaddress
import logging
import random
import time
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse

import aiohttp

POOL = "all.api.radio-browser.info"
FALLBACK = "de1.api.radio-browser.info"
SERVERS_SECONDS = 24 * 3600
# The service itself keeps its answers for up to ten minutes.
CACHE_SECONDS = 600
CACHE_ENTRIES = 500
RESULTS = 25
SHORTEST = 2

logger = logging.getLogger("VectoBeat.Radio")


@dataclass(frozen=True)
class Station:
    name: str
    url: str
    country: str
    homepage: str


def is_public(url: str) -> bool:
    """Return whether an address leads into the internet. The list is open to everybody, so it is checked."""
    parsed = urlparse(url)
    host = parsed.hostname or ""
    if parsed.scheme not in ("http", "https") or not host:
        return False
    try:
        return ipaddress.ip_address(host).is_global
    except ValueError:
        return "." in host and not host.endswith((".local", ".internal", ".localhost", ".lan", ".home", ".arpa"))


class RadioService:
    def __init__(self) -> None:
        self._session: Optional[aiohttp.ClientSession] = None
        self._servers: Tuple[float, List[str]] = (0.0, [])
        self._found: Dict[str, Tuple[float, List[Station]]] = {}

    async def close(self) -> None:
        if self._session:
            await self._session.close()
            self._session = None

    async def _server(self) -> str:
        """Pick one of the servers of the project, as it asks its users to do."""
        until, servers = self._servers
        if until < time.monotonic():
            loop = asyncio.get_running_loop()
            names = set()
            try:
                for entry in await loop.getaddrinfo(POOL, 443):
                    names.add((await loop.getnameinfo((str(entry[4][0]), 443), 0))[0])
            except OSError as exc:
                logger.debug("Radio servers not found by name: %s", exc)
            servers = [name for name in names if name.endswith(".radio-browser.info")] or [FALLBACK]
            self._servers = (time.monotonic() + SERVERS_SECONDS, servers)
        return random.choice(servers)  # NOSONAR: spreads the load, not a secret

    async def _ask(self, **wanted: str) -> List[Dict[str, Any]]:
        if self._session is None or self._session.closed:
            self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=4), headers={"User-Agent": "VectoBeat"})
        params = {**wanted, "hidebroken": "true", "order": "votes", "reverse": "true", "limit": str(RESULTS)}
        async with self._session.get(f"https://{await self._server()}/json/stations/search", params=params) as response:
            response.raise_for_status()
            return list(await response.json())

    async def search(self, text: str) -> List[Station]:
        """Return stations by name, and by genre if there are few, the most liked ones first."""
        wanted = " ".join(text.split())[:80]
        if len(wanted) < SHORTEST:
            return []
        key = wanted.lower()
        until, known = self._found.get(key, (0.0, []))
        if until > time.monotonic():
            return known
        rows = await self._ask(name=wanted)
        if len(rows) < 5:
            rows += await self._ask(tag=key)
        stations: Dict[str, Station] = {}
        for row in rows:
            name = " ".join(str(row.get("name") or "").split())[:100]
            url = str(row.get("url_resolved") or row.get("url") or "")
            if name and is_public(url):
                stations.setdefault(name, Station(name, url, str(row.get("country") or ""), str(row.get("homepage") or "")))
        found = list(stations.values())[:RESULTS]
        if len(self._found) >= CACHE_ENTRIES:
            self._found.clear()
        self._found[key] = (time.monotonic() + CACHE_SECONDS, found)
        return found

    async def find(self, text: str) -> Optional[Station]:
        """Return the station with exactly this name, or the first one that fits."""
        stations = await self.search(text)
        return next((entry for entry in stations if entry.name.lower() == text.strip().lower()), stations[0] if stations else None)
