"""Puts the songs that were found into the queue."""

from __future__ import annotations

from typing import Any, Dict, List, Optional

import discord
import lavalink

from src.commands.music.common import MSG_NOTHING_FOUND
from src.services.bot_options import option
from src.services.voting.rules import arrange, mode_of, verdict
from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import Part
from src.utils.replies import ERROR_SECONDS, send_short, short_answer
from src.utils.time import ms_to_clock
from src.utils.tone import say


class Adding(Part):
    """Puts the songs that were found into the queue."""

    async def add_songs(
        self,
        inter: discord.Interaction,
        player: lavalink.DefaultPlayer,
        tracks: List[lavalink.AudioTrack],
        *,
        several: bool = False,
        name: Optional[str] = None,
        own: bool = False,
    ) -> int:
        """Add songs under every rule of the server and answer. Returns how many were added.

        Without ``several`` the first song that is allowed is taken. ``own`` is for files and radio stations:
        the plan's list of music services does not apply to them.
        """
        assert inter.guild is not None
        public_lang = language_for(inter, public=True)
        requester = inter.user if isinstance(inter.user, discord.abc.User) else None
        tracks = self._tag_tracks(tracks, requester)
        hints: List[str] = []
        filtered = await self._filter_songs(inter, tracks)
        if not filtered.tracks:
            await short_answer(inter, filtered.reason or MSG_NOTHING_FOUND)
            return 0
        if several and (note := filtered.note(public_lang)):
            hints.append(note)
        tracks = filtered.tracks
        if not own:
            total = len(tracks)
            tracks, allowed_sources = await self._apply_source_policy(inter.guild, tracks)
            if not tracks:
                await send_short(inter, self._source_policy_blocked(allowed_sources, public_lang))
                return 0
            if allowed_sources and len(tracks) < total:
                hints.append(self._source_policy_warning(total - len(tracks), allowed_sources, public_lang))

        selected = tracks if several else tracks[:1]
        # A radio station has no length.
        if not (own and getattr(selected[0], "is_stream", False)):
            selected, limit_hint = await self._apply_song_rules(inter, player, selected)
            if not selected:
                await send_short(inter, limit_hint or t(MSG_NOTHING_FOUND, public_lang))
                return 0
            if limit_hint:
                hints.append(limit_hint)

        allowed, capacity = await self._guard_queue_capacity(inter.guild.id, len(player.queue), len(selected))
        if not allowed and capacity:
            await self._notify_capacity_block(inter.guild.id, capacity)
            room = self._queue_limit_message(capacity, public_lang)
            if not several or capacity.remaining <= 0:
                await send_short(inter, room)
                return 0
            # The start of a long playlist is better than nothing.
            selected = selected[: int(capacity.remaining)]
            hints.append(room)

        first = selected[0]
        add_mode = await mode_of(self.bot, inter.guild.id, "add")
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        # Without music there is nobody to ask, the song starts at once.
        if add_mode == "vote" and player.current and isinstance(member, discord.Member):
            if verdict(self.bot, inter.guild.id, member, add_mode) == "vote":
                await self._ask_to_add(inter, player, selected)
                return 0

        should_start = not player.is_playing and not player.paused and not player.current and not getattr(player, "starting", False)
        for track in selected:
            player.add(track)

        copilot_meta = await self._tidy_new_songs(inter.guild.id, player, selected)
        await arrange(self.bot, player)

        wait = 0 if should_start else self._wait_for(player, first)
        factory = EmbedFactory(inter.guild.id, public_lang)
        if should_start:
            # The answer to this command says it already.
            player.store("skip_announcement", True)
            await player.play()
            embed = factory.track_card(
                title=first.title,
                author=first.author,
                duration=ms_to_clock(first.duration),
                url=first.uri,
                requester=inter.user.display_name if requester else None,
                thumbnail=getattr(first, "artwork_url", None),
            )
            wait_text = say(self.bot, inter.guild.id, "Playing now", public_lang)
        else:
            title = say(self.bot, inter.guild.id, "Added to the queue", public_lang)
            embed = factory.success(title, f"**{first.title}** — `{first.author}`")
            wait_text = f"`{ms_to_clock(wait)}`"
        source = f"`{getattr(first, 'source_name', '–')}`"
        embed.add_field(name=t("Source", public_lang), value=source, inline=True)
        embed.add_field(name=t("Waiting time", public_lang), value=wait_text, inline=True)
        if len(selected) > 1:
            added = t("**{count}** songs added", public_lang, count=len(selected))
            embed.add_field(name=t("Queue", public_lang), value=added, inline=False)
        if name:
            embed.add_field(name=t("Playlist", public_lang), value=name, inline=True)
        if hints:
            embed.add_field(name=t("Not everything was added", public_lang), value="\n".join(hints)[:1024], inline=False)

        meta: Dict[str, Any] = {"count": len(selected)}
        if copilot_meta.get("actions"):
            meta["copilot"] = copilot_meta
            tidied = self._tidied_up(copilot_meta["actions"], public_lang)
            embed.add_field(name=t("I tidied up the queue", public_lang), value=tidied, inline=False)
        await self._publish_queue_state(player, "tracks_added", meta)
        message = await inter.followup.send(view=card(embed), wait=True)
        if message and self._session() and await option(self.bot, inter.guild.id, "playerMessage") == "one":
            # One message for the music is enough, and that is the player.
            await message.delete(delay=ERROR_SECONDS)
        await self._apply_automation_rules(inter.guild.id, player, "play")
        await self._record_compliance(inter.guild.id, "queue_add", {"count": len(selected)})
        await self._record_analytics(
            inter.guild.id,
            "queue_add",
            {"count": len(selected), "policy_hint": bool(hints)},
        )
        return len(selected)
