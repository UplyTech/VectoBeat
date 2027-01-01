"""Searches songs and puts them into the queue."""

from __future__ import annotations

import random
import time
from collections import deque
from typing import Any, Dict, List

import discord

from src.services.panel.common import SEARCHES, SEARCH_SECONDS, SUGGESTIONS, _track
from src.services.panel_errors import PanelError as PanelError
from src.services.voting.rules import arrange
from src.utils.part import Part
from src.utils.youtube import refused


class PanelSearch(Part):
    """Searches songs and puts them into the queue."""

    async def _add(self, guild: discord.Guild, player: Any, tracks: List[Any], reason: str) -> int:
        """Queue as many tracks as the plan of this server allows."""
        tracks, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, tracks)
        if not tracks:
            raise PanelError("source_not_in_plan")
        capacity = await self.bot.server_settings.check_queue_capacity(
            guild.id, existing_tracks=len(player.queue), tracks_to_add=len(tracks)
        )
        accepted = tracks if capacity.allowed else tracks[: max(0, int(capacity.remaining))]
        if not accepted:
            raise PanelError("queue_full")
        for track in accepted:
            player.add(track)
        await arrange(self.bot, player)
        if accepted and not player.current and getattr(player, "starting", False) is not True:
            await player.play()
        await self._publish(player, reason)
        return len(accepted)

    async def _play(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
        if refused(query):
            raise PanelError("youtube_off")
        player = await self._connect(guild, data.get("channelId"))
        search = query if query.startswith(("http://", "https://")) else f"ytsearch:{query}"
        result = await self.bot.lavalink.get_tracks(search)
        tracks = list(result.tracks)
        if not tracks:
            raise PanelError("nothing_found", 404)
        is_playlist = str(getattr(result.load_type, "name", result.load_type)).upper().startswith("PLAYLIST")
        chosen = tracks if is_playlist else tracks[:1]
        requester = int(data["actorId"]) if str(data.get("actorId") or "").isdigit() else 0
        for track in chosen:
            track.requester = requester
        added = await self._add(guild, player, chosen, "tracks_added")
        return {"added": added, "title": chosen[0].title}

    def _check_pace(self, actor: Any) -> None:
        """Searching while typing is fine, a script is not."""
        now = time.monotonic()
        if len(self._searches) > 5000:
            self._searches.clear()
        recent = self._searches.setdefault(str(actor or ""), deque())
        while recent and recent[0] <= now - SEARCH_SECONDS:
            recent.popleft()
        if len(recent) >= SEARCHES:
            raise PanelError("too_fast", 429)
        recent.append(now)

    async def _search(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Suggestions while typing, or what is behind a link. Nothing is played."""
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
        self._check_pace(data.get("actorId"))
        if refused(query):
            raise PanelError("youtube_off")
        is_link = query.startswith(("http://", "https://"))
        cache = None if is_link else getattr(self.bot, "search_cache", None)
        cached = cache.get(f"ytsearch:{query}") if cache else None
        name = None
        is_playlist = False
        if cached:
            tracks = cached[1]
        else:
            result = await self.bot.lavalink.get_tracks(query if is_link else f"ytsearch:{query}")
            tracks = list(result.tracks)
            is_playlist = is_link and str(getattr(result.load_type, "name", result.load_type)).upper().startswith("PLAYLIST")
            name = getattr(getattr(result, "playlist_info", None), "name", None)
            if cache:
                cache.set(f"ytsearch:{query}", result)
        tracks, _sources, _level = await self.bot.server_settings.filter_tracks_for_guild(guild.id, tracks)
        songs = [_track(track) for track in tracks[:SUGGESTIONS]]
        if not (is_playlist and tracks):
            return {"kind": "songs", "songs": songs}
        return {
            "kind": "playlist",
            "name": name or "",
            "count": len(tracks),
            "duration": sum(int(getattr(track, "duration", 0) or 0) for track in tracks),
            "songs": songs,
        }

    async def _mood(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """One tap on a mood: join and play a mix of songs. The website picks the search words."""
        queries = [str(query)[:100] for query in data.get("queries", [])]
        player = await self._connect(guild, data.get("channelId"))
        songs = await self._starter_songs(guild, queries)
        if not songs:
            raise PanelError("nothing_found", 404)
        random.shuffle(songs)  # NOSONAR: order of songs, not a secret
        for song in songs:
            song.requester = self._user_id(data.get("actorId"))
        added = await self._add(guild, player, songs, "tracks_added")
        return {"added": added, "title": songs[0].title}
