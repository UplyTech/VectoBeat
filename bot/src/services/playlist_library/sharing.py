"""Shares a playlist with a code and saves a whole evening."""

from __future__ import annotations

import asyncio
import json
import re
import secrets
from datetime import datetime
from typing import Any, Dict, Optional

import discord

from src.services.panel_errors import PanelError
from src.services.playlist_library.common import (
    CODE_LENGTH, CODE_LETTERS, EVENING_SONGS, LOOKUPS_AT_ONCE, LOOKUP_SECONDS, SHARE_SECONDS,
)
from src.services.playlist_library.songs import _read, service_of
from src.services.playlist_service import PlaylistService
from src.utils.part import Part
from src.utils.youtube import refused


class Sharing(Part):
    """Shares a playlist with a code and saves a whole evening."""

    # ------------------------------------------------------------------ share
    @staticmethod
    def _code(text: str) -> Optional[str]:
        """Find a share code in what was pasted: the bare code, written with or without a dash, or our link."""
        link = re.search(r"/playlist/([\w-]+)/?(?:[?#].*)?$", text)
        # Spotify and others have /playlist/ in their links as well.
        if link and service_of(text):
            return None
        code = re.sub(r"[\s-]", "", link.group(1) if link else text).upper()
        return code if re.fullmatch(f"[{CODE_LETTERS}]{{{CODE_LENGTH}}}", code) else None

    async def share(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Store a copy without names under a code. Whoever has the code can take it over for 30 days."""
        name = self.panel._name(data).lower()
        raw = await self._redis.get(PlaylistService._key(guild.id, name))
        if not raw:
            raise PanelError("playlist_missing", 404)
        playlist = _read(raw)
        if not playlist["tracks"]:
            raise PanelError("playlist_empty")
        code = "".join(secrets.choice(CODE_LETTERS) for _ in range(CODE_LENGTH))
        copy = {
            "title": playlist["meta"].get("title") or name,
            "server": str(guild.name),
            "tracks": [{"encoded": song.get("encoded") or song.get("track"), "info": song["info"]} for song in playlist["tracks"]],
        }
        await self._redis.set(f"playlist-share:{code}", json.dumps(copy), ex=SHARE_SECONDS)
        return {"code": f"{code[:5]}-{code[5:]}", "days": SHARE_SECONDS // 86400}

    # ------------------------------------------------------------------ from an evening
    async def from_evening(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Make a playlist of the songs that ran between two times, each one once and in their order."""
        title = self.panel._name(data)
        begin, end = (datetime.fromisoformat(str(data.get(edge)).replace("Z", "+00:00")) for edge in ("from", "to"))
        entries: Dict[str, Dict[str, Any]] = {}
        for entry in reversed(await self.panel.stored_history(guild.id)):
            if begin <= datetime.fromisoformat(entry["playedAt"]) <= end:
                entries.setdefault(entry.get("uri") or f"{entry['title']} {entry['author']}", entry)
        if not entries:
            raise PanelError("evening_gone", 404)
        requester = self.panel._user_id(data.get("actorId"))
        slots = asyncio.Semaphore(LOOKUPS_AT_ONCE)

        async def song(entry: Dict[str, Any]) -> Optional[Dict[str, Any]]:
            if entry.get("encoded"):
                info = {
                    "identifier": entry.get("identifier") or "", "isSeekable": True, "isStream": False, "author": entry["author"], "length": entry["duration"],
                    "title": entry["title"], "uri": entry.get("uri"), "sourceName": entry.get("source"), "artworkUrl": entry.get("artworkUrl"),
                }
                return {"encoded": entry["encoded"], "info": info, "requester": requester}
            # Songs from before this function existed have to be looked up again.
            async with slots:
                query = (None if refused(entry.get("uri") or "") else entry.get("uri")) or f"ytsearch:{entry['title']} {entry['author']}"
                try:
                    tracks = list((await self.bot.lavalink.get_tracks(query)).tracks)[:1]
                except Exception as exc:
                    self.logger.debug("Song of an evening not found again: %r", exc)
                    return None
                for track in tracks:
                    track.requester = requester
                return PlaylistService._serialise(tracks)[0] if tracks else None

        work = [asyncio.ensure_future(song(entry)) for entry in list(entries.values())[:EVENING_SONGS]]
        done, late = await asyncio.wait(work, timeout=LOOKUP_SECONDS)
        for task in late:
            task.cancel()
        songs = [task.result() for task in work if task in done]
        found = [entry for entry in songs if entry]
        if not found:
            raise PanelError("nothing_found", 404)
        name = await self._create(guild.id, title, found, data, "evening")
        return {"name": name, "title": title, "count": len(found), "missing": len(entries) - len(found)}
