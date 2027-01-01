"""Loads playlists from music services."""

from __future__ import annotations

import asyncio
import json
import re
import time
from typing import Any, Dict, List, Optional, Set, Tuple

import discord

from src.services.panel_errors import PanelError
from src.services.playlist_library.common import LOOKUP_SECONDS, MAX_SONGS, SOURCES_SECONDS
from src.services.playlist_library.songs import SERVICES, _length, _shown, service_of
from src.services.playlist_service import PlaylistService
from src.utils.part import Part
from src.utils.tracks import load_kind
from src.utils.youtube import refused, youtube_enabled


class PlaylistSources(Part):
    """Loads playlists from music services."""

    # ------------------------------------------------------------------ from a link
    async def _known_sources(self) -> Optional[Set[str]]:
        """Return the sources Lavalink has, or None if it cannot be asked."""
        until, known = self._sources
        if known is not None and until > time.monotonic():
            return known
        found: Set[str] = set()
        for node in self.bot.lavalink.node_manager.available_nodes:
            try:
                info = await asyncio.wait_for(node.get_info(), 3)
                found.update(str(name).lower() for name in info.get("sourceManagers", []))
            except Exception as exc:
                self.logger.debug("Lavalink did not name its sources: %r", exc)
        if not found:
            return None
        self._sources = (time.monotonic() + SOURCES_SECONDS, found)
        return found

    async def sources(self, guild: discord.Guild, _data: Dict[str, Any]) -> Dict[str, Any]:
        """Name the services a link may come from: working ones, those outside the plan and those the bot cannot read."""
        known = await self._known_sources()
        _level, allowed = await self.bot.server_settings.source_policy(guild.id)
        answer: Dict[str, Any] = {"works": [], "plan": [], "missing": [], "sure": known is not None}
        for name, _hosts, source in SERVICES:
            if (known is not None and source not in known) or (source == "youtube" and not youtube_enabled()):
                answer["missing"].append(name)
            else:
                answer["works" if allowed is None or source in allowed else "plan"].append(name)
        return answer

    async def _load(self, guild: discord.Guild, query: str, data: Dict[str, Any], *, whole: bool = False) -> Tuple[List[Dict[str, Any]], str, int]:
        """Return the songs behind a search or link, the name of the list and how many songs the plan leaves out."""
        is_link = query.startswith(("http://", "https://"))
        if is_link:
            service = service_of(query)
            if service is None:
                raise PanelError("link_unknown", 400)
            if refused(query):
                raise PanelError("youtube_off")
            known = await self._known_sources()
            if known is not None and service[1] not in known:
                raise PanelError("source_missing")
        try:
            result = await asyncio.wait_for(self.bot.lavalink.get_tracks(query if is_link else f"ytsearch:{query}"), LOOKUP_SECONDS)
        except asyncio.TimeoutError as exc:
            raise PanelError("link_slow", 504) from exc
        kind = load_kind(result)
        if kind == "error":
            raise PanelError("link_closed" if is_link else "nothing_found", 404)
        tracks = list(result.tracks)
        if not tracks:
            raise PanelError("link_closed" if is_link else "nothing_found", 404)
        if whole and kind != "playlist":
            raise PanelError("link_is_song", 400)
        if kind != "playlist":
            tracks = tracks[:1]
        fitting, _allowed, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, tracks)
        if not fitting:
            raise PanelError("source_not_in_plan")
        requester = self.panel._user_id(data.get("actorId"))
        for track in fitting:
            track.requester = requester
        name = getattr(getattr(result, "playlist_info", None), "name", None) or ""
        return PlaylistService._serialise(fitting), str(name), len(tracks) - len(fitting)

    async def take_over(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Copy a playlist from a music service or another server. With ``look`` it is only shown."""
        source = str(data.get("source") or "").strip()[:500]
        code = self._code(source)
        shared_by = None
        if code:
            raw = await self._redis.get(f"playlist-share:{code}")
            if not raw:
                raise PanelError("code_unknown", 404)
            shared = json.loads(raw)
            songs, title, left_out, shared_by = shared["tracks"], shared["title"], 0, shared.get("server")
        elif source.startswith(("http://", "https://")):
            self.panel._check_pace(data.get("actorId"))
            songs, title, left_out = await self._load(guild, source, data, whole=True)
        else:
            raise PanelError("link_unknown", 400)
        title = re.sub(r"\s*:\s*", " ", str(data.get("name") or title)).strip()[:50] or "Playlist"
        answer = {"title": title, "count": len(songs), "duration": _length(songs), "leftOut": left_out, "server": shared_by}
        if data.get("look"):
            shown = [_shown({**song, "id": str(place), "requester": None}) for place, song in enumerate(songs[:5])]
            return {**answer, "songs": shown}
        requester = self.panel._user_id(data.get("actorId"))
        name = await self._create(guild.id, title, [{**song, "requester": requester} for song in songs], data, "imported", free_name=True)
        return {**answer, "name": name, "count": min(len(songs), MAX_SONGS)}
