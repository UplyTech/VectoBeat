"""Lyric lookup helpers used to surface synced snippets in embeds."""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Dict, Optional, cast

import aiohttp

from src.services.lyrics.lines import LyricsResult
from src.services.lyrics.reading import LyricsReading


class LyricsService(LyricsReading):
    """Fetch synced lyrics from public APIs and format snippets."""

    API_URL = "https://lrclib.net/api/search"

    def __init__(self, *, logger: Optional[logging.Logger] = None, cache_ttl: int = 3600) -> None:
        self.logger = logger or logging.getLogger("VectoBeat.Lyrics")
        self.cache_ttl = cache_ttl
        self._cache: Dict[str, tuple[float, Optional[LyricsResult]]] = {}
        self._session: Optional[aiohttp.ClientSession] = None

    # ------------------------------------------------------------------ lifecycle
    async def close(self) -> None:
        """Close the underlying HTTP session when the bot shuts down."""

        if self._session and not self._session.closed:
            await self._session.close()
        self._session = None

    async def _client(self) -> aiohttp.ClientSession:
        if self._session is None or self._session.closed:
            timeout = aiohttp.ClientTimeout(total=6)
            self._session = aiohttp.ClientSession(timeout=timeout)
        return self._session

    # ------------------------------------------------------------------ cache helpers
    @staticmethod
    def _cache_key(title: str, artist: Optional[str]) -> str:
        safe_artist = (artist or "unknown").strip().lower()
        safe_title = (title or "unknown").strip().lower()
        return f"{safe_artist}::{safe_title}"

    def _cache_get(self, key: str) -> Optional[LyricsResult]:
        cached = self._cache.get(key)
        if not cached:
            return None
        timestamp, payload = cached
        if time.monotonic() - timestamp > self.cache_ttl:
            self._cache.pop(key, None)
            return None
        return payload

    def _cache_set(self, key: str, payload: Optional[LyricsResult]) -> None:
        self._cache[key] = (time.monotonic(), payload)

    # ------------------------------------------------------------------ lookup + parsing
    async def fetch(
        self,
        *,
        title: str,
        artist: Optional[str] = None,
        duration_ms: Optional[int] = None,
    ) -> Optional[LyricsResult]:
        """Fetch synced lyrics for the supplied title/artist pair."""
        if not title:
            return None

        cache_key = self._cache_key(title, artist)
        cached = self._cache_get(cache_key)
        if cached is not None:
            return cached

        query = " ".join(filter(None, (artist, title))).strip()
        if not query:
            return None

        session = await self._client()
        try:
            async with session.get(self.API_URL, params={"q": query}) as resp:
                if resp.status != 200:
                    self.logger.debug("Lyrics lookup failed with HTTP %s for query '%s'", resp.status, query)
                    self._cache_set(cache_key, None)
                    return None
                payload = await resp.json()
        except (aiohttp.ClientError, asyncio.TimeoutError) as exc:
            self.logger.debug("Lyrics lookup error for '%s': %s", query, exc)
            self._cache_set(cache_key, None)
            return None

        if not isinstance(payload, list) or not payload:
            self._cache_set(cache_key, None)
            return None

        candidate = self._select_candidate(payload, duration_ms)
        if not candidate:
            self._cache_set(cache_key, None)
            return None

        lines = self._parse_synced(candidate.get("syncedLyrics") or "")
        if not lines:
            self._cache_set(cache_key, None)
            return None

        result = cast(LyricsResult, {
            "source": "LRCLIB",
            "provider_url": f"https://lrclib.net/songs/{candidate.get('id')}" if candidate.get("id") else None,
            "track": candidate.get("trackName") or title,
            "artist": candidate.get("artistName") or artist or "unknown",
            "lines": lines,
        })
        self._cache_set(cache_key, result)
        return result
