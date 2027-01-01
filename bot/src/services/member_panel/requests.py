"""Wishes and votes of guests."""

from __future__ import annotations

from typing import Any, Dict

import discord

from src.services import seats
from src.services.bot_options import option
from src.services.panel_service import PanelError
from src.services.voting.votes import propose, vote
from src.services.voting.rules import verdict, votes_needed
from src.utils.part import Part
from src.utils.tracks import visible_song
from src.utils.youtube import refused


class MemberRequests(Part):
    """Wishes and votes of guests."""

    async def _member_request(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        member = await self._open(guild, data, take_part=True)
        user_id = int(data["actorId"])
        query = str(data.get("query") or "").strip()[:500]
        if not query:
            raise PanelError("query_missing", 400)
        if refused(query):
            raise PanelError("youtube_off")
        may = verdict(self.bot, guild.id, member, await self.bot.server_settings.add_mode(guild.id))
        if may == "dj":
            raise PanelError("add_dj_only", 403)
        seat = self._seat_of(guild, user_id)
        if seat is None:
            raise PanelError("join_voice")
        search = query if query.startswith(("http://", "https://")) else f"ytsearch:{query}"
        found = list((await self.bot.lavalink.get_tracks(search)).tracks)[:1]
        if not found:
            raise PanelError("nothing_found", 404)
        found[0].requester = user_id
        seats.start_in(self.bot, guild, seat)
        player = await self._connect(guild, str(seat.id))
        rules = await self.bot.server_settings.song_rules(guild.id)
        is_dj = self.bot.dj_permissions.is_dj(guild.id, member)
        accepted, too_long, _over = rules.pick(found, player.queue, user_id, unlimited=is_dj)
        if not accepted:
            raise PanelError("song_too_long" if too_long else "person_limit")

        async def run() -> None:
            await self._add(guild, player, accepted, "tracks_added")

        # Without music there is nobody to ask, the song starts at once.
        if may == "vote" and player.current:
            if user_id not in await self._listeners_now(guild, player):
                raise PanelError("join_channel")
            proposal = propose(player, "add", found[0].title, user_id, run)
            missing, _again = await vote(player, proposal.id, user_id, await self._listeners_now(guild, player)) or (0, False)
            if missing:
                return {"status": "vote", "title": found[0].title, "missing": missing}
            return {"status": "added", "title": found[0].title}
        await run()
        return {"status": "added", "title": found[0].title}

    async def _member_vote(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """Vote for the open question ``id``, or without it for skipping the current song."""
        member = await self._open(guild, data, take_part=True)
        user_id = int(data["actorId"])
        is_dj = self.bot.dj_permissions.is_dj(guild.id, member)
        player = self._player(guild)
        if not data.get("id") and not is_dj and await self.bot.server_settings.skip_mode(guild.id) == "dj":
            raise PanelError("skip_dj_only", 403)
        listeners = await self._listeners_now(guild, player)
        if user_id not in listeners:
            raise PanelError("join_channel")
        if data.get("id"):
            counted = await vote(player, str(data["id"]), user_id, listeners, decides=is_dj)
            if counted is None:
                raise PanelError("vote_over")
            return {"missing": counted[0]}

        percent = await option(self.bot, guild.id, "voteSkipPercent")
        # The same votes as /voteskip. No awaits up to the skip, so that two votes cannot skip two songs.
        current = visible_song(player)
        if not current:
            raise PanelError("nothing_playing")
        voted_track, votes = player.fetch("skip_votes") or (None, None)
        if voted_track is not current:
            votes = set()
        if votes is None:  # the player is already switching
            raise PanelError("vote_over")
        votes.add(user_id)
        missing = 0 if is_dj else votes_needed(len(listeners), percent) - len(votes & listeners)
        player.store("skip_votes", (current, votes if missing > 0 else None))
        if missing > 0:
            return {"missing": missing}
        try:
            await player.skip()
        except Exception:
            player.store("skip_votes", (current, votes))
            raise
        await self._publish(player, "skipped")
        return {"missing": 0}
