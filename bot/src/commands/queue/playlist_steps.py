"""The single steps of /playlist load."""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Tuple

import discord
import lavalink

from src.utils.embeds import EmbedFactory
from src.utils.i18n import t, tn
from src.utils.part import Part


class PlaylistSteps(Part):
    """The single steps of /playlist load."""

    @staticmethod
    async def _empty_queue(player: lavalink.DefaultPlayer) -> None:
        """Empty the queue and end the song, without autoplay jumping in."""
        autop_flag = player.fetch("autoplay_enabled")
        player.queue.clear()
        if player.current:
            if autop_flag is not None:
                player.store("autoplay_enabled", False)
            try:
                await player.stop()
            except Exception:
                pass
            finally:
                if autop_flag is not None:
                    player.store("autoplay_enabled", autop_flag)

    async def _allowed_songs(
        self, guild_id: int, tracks: List[lavalink.AudioTrack], lang: str
    ) -> Tuple[List[lavalink.AudioTrack], Optional[str]]:
        """Return the songs whose source the server allows, and a hint about those that were left out."""
        policy_hint: Optional[str] = None
        settings_service = self._settings_service()
        if settings_service:
            filtered_tracks, allowed_sources, _level = await settings_service.filter_tracks_for_guild(
                guild_id,
                tracks,
            )
            if not filtered_tracks:
                return [], None
            if allowed_sources and len(filtered_tracks) < len(tracks):
                removed = len(tracks) - len(filtered_tracks)
                allowed_text = ", ".join(sorted(src.replace("_", " ").title() for src in allowed_sources))
                policy_hint = tn(
                    "{count} song was left out. This server can only play songs from these sources: {sources}.",
                    "{count} songs were left out. This server can only play songs from these sources: {sources}.",
                    removed,
                    lang,
                    sources=allowed_text,
                )
            tracks = filtered_tracks
        return tracks, policy_hint

    def _loaded_embed(
        self,
        factory: EmbedFactory,
        lang: str,
        name: str,
        tracks: List[lavalink.AudioTrack],
        player: lavalink.DefaultPlayer,
        metadata: Optional[Dict[str, Any]],
        policy_hint: Optional[str],
    ) -> discord.Embed:
        summary = "\n".join(f"`{idx+1}` {track.title}" for idx, track in enumerate(tracks[:5]))
        if len(tracks) > 5:
            summary += "\n" + t("… and {count} more", lang, count=len(tracks) - 5)

        load_message = tn(
            "{count} song from `{name}` is in the queue.",
            "{count} songs from `{name}` are in the queue.",
            len(tracks),
            lang,
            name=name,
        )
        embed = factory.success(t("Playlist loaded", lang), load_message)
        embed.add_field(name=t("Songs", lang), value=summary, inline=False)
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        if metadata and isinstance(metadata.get("sync"), dict):
            source = metadata["sync"].get("source")
            if isinstance(source, str) and source:
                embed.add_field(name=t("Kept up to date from", lang), value=source, inline=False)
        if policy_hint:
            embed.add_field(name=t("Not everything was added", lang), value=policy_hint, inline=False)
        return embed
