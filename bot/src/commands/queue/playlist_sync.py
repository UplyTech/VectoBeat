"""Keeps a saved playlist equal to its source."""

from __future__ import annotations

from datetime import datetime

import discord
from discord import app_commands

from src.commands.queue.common import MSG_PLAYLISTS_UNAVAILABLE
from src.commands.queue.group import playlist
from src.services.playlists.errors import PlaylistStorageError
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart
from src.utils.progress import SlashProgress
from src.utils.tracks import load_kind
from src.utils.youtube import LINK_REFUSED, refused


class PlaylistSync(CommandPart):
    """Keeps a saved playlist equal to its source."""

    @playlist.command(name="sync", description="Link a playlist from another service. It stays up to date by itself.")
    @app_commands.describe(
        name="A short name for the playlist",
        source_url="Link to the playlist, for example on YouTube or Spotify",
    )
    async def playlist_sync(self, inter: discord.Interaction, name: str, source_url: str) -> None:
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not await self._may_link(inter, factory, name, source_url):
            return
        assert inter.guild is not None
        cleaned, normalised_url = name.strip(), source_url.strip()

        await inter.response.defer(ephemeral=True)
        progress = SlashProgress(inter, t("Linking playlist", lang))
        await progress.start(t("One moment, please …", lang))
        if refused(normalised_url):
            return await progress.fail(t(LINK_REFUSED, lang))
        try:
            result = await self.bot.lavalink.get_tracks(normalised_url)
        except Exception as exc:  # pragma: no cover - network safeguard
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed fetching remote playlist for guild %s (%s): %s",
                    inter.guild.id,
                    normalised_url,
                    exc,
                )
            return await progress.fail(t("I can't open this link.", lang))

        remote_tracks = list(result.tracks or [])
        if not remote_tracks:
            return await progress.fail(t("I found no songs there. Please use the link of a playlist.", lang))

        requester_id = inter.user.id if isinstance(inter.user, discord.User) else None
        if requester_id:
            for track in remote_tracks:
                track.requester = requester_id

        metadata = {
            "sync": {
                "source": normalised_url,
                "loadType": load_kind(result),
                "lastSyncedAt": datetime.utcnow().isoformat(),
                "trackCount": len(remote_tracks),
            }
        }

        try:
            await self._playlist_service().save_playlist(inter.guild.id, cleaned, remote_tracks, metadata=metadata)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist sync save failed for '%s' (guild %s): %s",
                    cleaned,
                    inter.guild.id,
                    exc,
                )
            return await progress.fail(t(MSG_PLAYLISTS_UNAVAILABLE, lang))

        embed = factory.success(
            t("Playlist linked", lang),
            tn(
                "`{name}` has {count} song. Every time you load it, I fetch the latest version.",
                "`{name}` has {count} songs. Every time you load it, I fetch the latest version.",
                len(remote_tracks),
                lang,
                name=cleaned,
            ),
        )
        embed.add_field(name=t("Source", lang), value=normalised_url, inline=False)
        await progress.finish(embed)
        await self._record_compliance(
            inter.guild.id,
            "playlist_sync",
            {"name": cleaned, "source": normalised_url, "tracks": len(remote_tracks)},
        )
        await self._record_analytics(
            inter.guild.id,
            "playlist_sync",
            {"name": cleaned, "tracks": len(remote_tracks)},
        )
