"""The command /playlist load."""

from __future__ import annotations

from typing import Any, Dict

import discord
from discord import app_commands

from src.commands.queue.common import MSG_GUILD_ONLY, MSG_PLAYLISTS_NEED_PLAN, MSG_PLAYLISTS_UNAVAILABLE
from src.commands.queue.group import playlist
from src.services.playlists.errors import PlaylistStorageError
from src.services.voting.rules import arrange, mode_of
from src.utils.cards import card, plain
from src.utils.command_topics import QUEUE, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart
from src.utils.progress import SlashProgress


class PlaylistLoad(CommandPart):
    """The command /playlist load."""

    @playlist.command(name="load", description="Add a saved playlist to the queue.",
                      extras=about(topic=QUEUE, place=6, words="load open laden playlist", example="friday"))
    @app_commands.describe(
        name="Name of the playlist",
        replace_queue="Stop the current song and empty the queue first",
    )
    async def playlist_load(self, inter: discord.Interaction, name: str, replace_queue: bool = False) -> None:
        lang = language_for(inter)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        factory = EmbedFactory(inter.guild.id, lang)
        if not await self._throttle_command(inter, "playlist_load"):
            return
        if await mode_of(self.bot, inter.guild.id, "add") in ("dj", "vote"):
            error = self._require_dj(inter, strict=True)  # a whole playlist is not put to the vote
        else:
            error = self._require_dj(inter)
        if error is not None:
            await inter.response.send_message(view=card(factory.error(error)), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or not player.is_connected:
            error_embed = factory.error(t("I need to be in a voice channel for this. Use `/connect` first.", lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        plan_tier, playlist_cap = await self._playlist_plan_state(inter.guild.id)
        if playlist_cap <= 0:
            upgrade_embed = factory.error(t(MSG_PLAYLISTS_NEED_PLAN, lang))
            await inter.response.send_message(view=card(upgrade_embed), ephemeral=True)
            return

        await inter.response.defer(ephemeral=True)
        progress = SlashProgress(inter, t("Loading playlist", lang))
        await progress.start(t("One moment, please …", lang))

        service = self._playlist_service()
        default_requester = inter.user.id if isinstance(inter.user, discord.User) else None
        cleaned_name = name.strip()
        try:
            tracks, metadata = await service.load_playlist(inter.guild.id, cleaned_name, default_requester=default_requester)
            if self.bot.logger:
                self.bot.logger.info(
                    "Loaded playlist with %s track(s) for guild %s by user %s",
                    len(tracks),
                    inter.guild.id,
                    inter.user.id,
                )
        except PlaylistStorageError as exc:
            if self.bot.logger:
                self.bot.logger.error("Playlist load failed (guild %s, user %s): %s", inter.guild.id, inter.user.id, exc)
            await progress.fail(t(MSG_PLAYLISTS_UNAVAILABLE, lang))
            return

        synced_remote = False
        playlist_sync_allowed = await self._playlist_sync_enabled(inter.guild.id)
        if metadata and metadata.get("sync") and playlist_sync_allowed:
            refreshed_bundle = await self._refresh_synced_playlist(inter.guild, cleaned_name, metadata, default_requester)
            if refreshed_bundle:
                tracks, metadata = refreshed_bundle
                synced_remote = True

        if not tracks:
            warning = factory.warning(t("There is no playlist called {name}.", lang, name=cleaned_name))
            return await progress.finish(warning)

        await progress.update(
            tn("Adding {count} song to the queue …", "Adding {count} songs to the queue …", len(tracks), lang)
        )
        if replace_queue:
            await self._empty_queue(player)

        if inter.guild:
            allowed, capacity = await self._guard_queue_capacity(
                inter.guild.id,
                len(player.queue),
                len(tracks),
            )
            if not allowed and capacity:
                await self._notify_capacity_block(inter.guild.id, capacity)
                await progress.fail(self._queue_limit_message(capacity, lang))
                return

        tracks, policy_hint = await self._allowed_songs(inter.guild.id, tracks, lang)
        if not tracks:
            await progress.finish(
                factory.warning(t("All songs in this playlist come from sources that this server can't use.", lang))
            )
            return

        should_start = not player.is_playing and not player.paused and not player.current and not getattr(player, "starting", False)

        for track in tracks:
            player.add(track)

        copilot_meta = await self._tidy_new_songs(inter.guild.id, player, tracks)
        await arrange(self.bot, player)

        if should_start:
            player.store("skip_announcement", True)
            await player.play()

        embed = self._loaded_embed(factory, lang, name, tracks, player, metadata if synced_remote else None, policy_hint)
        await progress.finish(embed)
        await self._log_dj_action(
            inter,
            "playlist:replace" if replace_queue else "playlist:load",
            details=f"{name} ({len(tracks)} ♪)",
        )
        meta: Dict[str, Any] = {"tracks": len(tracks)}
        if copilot_meta.get("actions"):
            meta["copilot"] = copilot_meta
        await self._publish_queue_state(inter.guild.id, player, "playlist_load", meta)
        await self._apply_automation_rules(inter.guild.id, player, "playlist_load")
        await self._record_compliance(
            inter.guild.id,
            "playlist_load",
            {"name": name, "tracks": len(tracks), "replace": replace_queue},
        )
