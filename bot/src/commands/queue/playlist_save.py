"""The command /playlist save."""

from __future__ import annotations

import math
from datetime import datetime, timezone
from typing import List

import discord
import lavalink
from discord import app_commands

from src.commands.queue.common import (
    MSG_GUILD_ONLY, MSG_PLAYLISTS_NEED_PLAN, MSG_PLAYLISTS_UNAVAILABLE, MSG_PLAYLIST_NAME,
)
from src.commands.queue.group import playlist
from src.services.playlists.errors import PlaylistStorageError
from src.utils.cards import card, plain
from src.utils.command_topics import QUEUE, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart
from src.utils.tracks import visible_song


class PlaylistSave(CommandPart):
    """The command /playlist save."""

    @playlist.command(name="save", description="Save the current queue as a playlist.",
                      extras=about(topic=QUEUE, place=5, words="save keep speichern playlist", example="friday"))
    @app_commands.describe(
        name="A short name for the playlist",
        include_current="Also save the song that is playing now",
    )
    async def playlist_save(self, inter: discord.Interaction, name: str, include_current: bool = True) -> None:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        factory = EmbedFactory(inter.guild.id, lang)
        if not await self._throttle_command(inter, "playlist_save"):
            return
        if (error := self._ensure_manage_guild(inter)) is not None:
            await inter.response.send_message(view=plain(error), ephemeral=True)
            return

        cleaned = name.strip()
        if not cleaned or len(cleaned) > 64:
            error_embed = factory.error(t(MSG_PLAYLIST_NAME, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or (not player.queue and not player.current):
            warning_embed = factory.warning(t("There are no songs to save.", lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        tracks: List[lavalink.AudioTrack] = []
        if include_current and (current := visible_song(player)):
            tracks.append(current)
        tracks.extend(player.queue)

        service = self._playlist_service()
        try:
            existing_names = await service.list_playlists(inter.guild.id)
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Failed to list playlists while saving for guild %s: %s",
                    inter.guild.id,
                    exc,
                )
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        normalised = cleaned.lower()
        existing_lookup = {entry.lower() for entry in existing_names}
        if (
            math.isfinite(playlist_cap)
            and playlist_cap > 0
            and len(existing_names) >= int(playlist_cap)
            and normalised not in existing_lookup
        ):
            warning_embed = factory.error(self._playlist_limit_message(plan_tier, int(playlist_cap), lang))
            await inter.response.send_message(view=card(warning_embed), ephemeral=True)
            return

        try:
            # The Control Panel shows who changed a playlist last.
            change = {"by": str(inter.user.id), "at": datetime.now(timezone.utc).isoformat(), "what": "created", "count": len(tracks), "title": ""}
            count = await service.save_playlist(inter.guild.id, cleaned, tracks, metadata={"title": cleaned, "change": change})
            if self.bot.logger:
                self.bot.logger.info(
                    "Playlist saved with %s track(s) for guild %s by user %s",
                    count,
                    inter.guild.id,
                    inter.user.id,
                )
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error(
                    "Playlist save failed (guild %s, user %s): %s",
                    inter.guild.id,
                    inter.user.id,
                    exc,
                )
            error_embed = factory.error(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        save_message = tn("{count} song saved as `{name}`.", "{count} songs saved as `{name}`.", count, lang, name=cleaned)
        embed = factory.success(t("Playlist saved", lang), save_message)
        embed.add_field(name=t("Tip", lang), value=t("`/playlist load` brings it back later.", lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._record_analytics(
            inter.guild.id,
            "playlist_save",
            {"name": cleaned, "tracks": len(tracks)},
        )
