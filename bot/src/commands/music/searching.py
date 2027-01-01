"""Finds songs and decides with the rules of the server whether they may play."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any, List, Optional, Tuple

import discord
import lavalink

from src.commands.music.common import URL_REGEX
from src.services.voting.rules import arrange
from src.services.song_rules import ask_listeners
from src.utils.i18n import language_for, t, tn
from src.utils.part import Part
from src.utils.tone import say


class Searching(Part):
    """Finds songs and decides with the rules of the server whether they may play."""

    def _say(self, inter: discord.Interaction, text: str, lang: str, **values: Any) -> str:
        """Translate a text in the tone of the server."""
        return say(self.bot, inter.guild.id if inter.guild else None, text, lang, **values)

    @staticmethod
    def _wait_for(player: lavalink.DefaultPlayer, track: lavalink.AudioTrack) -> int:
        """Return the milliseconds until ``track`` begins."""
        wait = max((player.current.duration or 0) - player.position, 0) if player.current else 0
        for waiting in player.queue:
            if waiting is track:
                break
            wait += waiting.duration or 0
        return wait

    def _tag_tracks(
        self, tracks: List[lavalink.AudioTrack], requester: Optional[discord.abc.User]
    ) -> List[lavalink.AudioTrack]:
        """Attach requester metadata to Lavalink track objects."""
        if requester:
            requester_id = requester.id
            for track in tracks:
                track.requester = requester_id
        return tracks

    async def _resolve(self, query: str) -> lavalink.LoadResult:
        query = query.strip()
        search_cache = getattr(self.bot, "search_cache", None)
        limits = getattr(self.bot, "search_limits", None)
        max_results = getattr(limits, "base_results", 5)
        if limits:
            try:
                latency = self.bot.latency * 1000
            except Exception:
                latency = 0
            shard_count = getattr(self.bot, "shard_count", 1) or 1
            players = len(getattr(self.bot.lavalink.player_manager, "players", {}))
            if latency > limits.high_latency_threshold_ms:
                max_results = max(limits.min_results, limits.base_results - 1)
            elif players > shard_count * 10:
                max_results = limits.min_results
            else:
                max_results = min(limits.max_results, limits.base_results + players // max(shard_count, 1))

        cached = None
        if URL_REGEX.match(query):
            result = await self.bot.lavalink.get_tracks(query)
            if getattr(result, "tracks", None):
                return result
        last: Optional[lavalink.LoadResult] = None
        if search_cache:
            cached = search_cache.get(query)
            if cached:
                load_type, tracks = cached
                return SimpleNamespace(load_type=load_type, tracks=tracks)  # type: ignore
        for prefix in ("ytsearch", "scsearch", "amsearch"):
            search_query = f"{prefix}:{query}" if prefix.endswith("search") else query
            result = await self.bot.lavalink.get_tracks(search_query)
            if getattr(result, "tracks", None):
                if max_results and len(result.tracks) > max_results:  # type: ignore
                    result.tracks = result.tracks[:max_results]  # type: ignore
                if search_cache:
                    payload = SimpleNamespace(
                        load_type=result.load_type,  # type: ignore
                        tracks=list(result.tracks),  # type: ignore
                    )
                    search_cache.set(query, payload)
                return result
            last = result
        if search_cache and last and getattr(last, "tracks", None):
            payload = SimpleNamespace(load_type=last.load_type, tracks=list(last.tracks))  # type: ignore
            search_cache.set(query, payload)
        return last or await self.bot.lavalink.get_tracks(query)

    async def _apply_song_rules(
        self, inter: discord.Interaction, player: lavalink.DefaultPlayer, tracks: List[lavalink.AudioTrack]
    ) -> Tuple[List[lavalink.AudioTrack], Optional[str]]:
        """Leave out songs that are too long or over the limit per person, and say why."""
        service = self._settings_service()
        if not service or not hasattr(service, "song_rules"):
            return tracks, None
        rules = await service.song_rules(inter.guild.id)
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        manager = self._dj_manager()
        is_dj = bool(manager and isinstance(member, discord.Member) and manager.is_dj(inter.guild.id, member))
        accepted, too_long, over = rules.pick(tracks, player.queue, inter.user.id, unlimited=is_dj)
        lang = language_for(inter, public=bool(accepted))
        lines = []
        if too_long and rules.max_ms:
            lines.append(tn("Songs here may be up to {count} minute long.", "Songs here may be up to {count} minutes long.", rules.max_ms // 60_000, lang))
        if over and rules.per_person:
            lines.append(tn("One person may have {count} song in the queue here.", "One person may have {count} songs in the queue here.", rules.per_person, lang))
        return accepted, "\n".join(lines) or None

    async def _ask_to_add(
        self, inter: discord.Interaction, player: lavalink.DefaultPlayer, tracks: List[lavalink.AudioTrack]
    ) -> None:
        """Let the listeners decide whether these songs go into the queue."""
        async def run() -> None:
            for track in tracks:
                player.add(track)
            await arrange(self.bot, player)
            if not player.current:
                await player.play()
            await self._publish_queue_state(player, "tracks_added", {"count": len(tracks)})

        label = f"**{tracks[0].title}** — `{tracks[0].author}`"
        if len(tracks) > 1:
            label += "\n" + t("… and {count} more", language_for(inter, public=True), count=len(tracks) - 1)
        await ask_listeners(self.bot, inter, player, "add", label, run)

    @staticmethod
    def _tidied_up(actions: List[str], lang: str) -> str:
        """Describe what the queue copilot did, one line per action such as ``deduped:3``."""
        lines = []
        for action in actions:
            name, count = action.split(":")
            if name == "deduped":
                lines.append(tn("{count} duplicate removed", "{count} duplicates removed", int(count), lang))
            elif name == "trimmed":
                lines.append(tn("{count} song was too long", "{count} songs were too long", int(count), lang))
            elif name == "reserved":
                lines.append(t("Different people take turns at the front", lang))
        return "\n".join(lines)
