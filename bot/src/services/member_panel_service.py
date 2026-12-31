"""The page for ordinary members (/s/<server>): look, request a song, vote.

The owner decides in the Control Panel how much of it is open. The bot checks that
as well as the membership itself, because the website only knows the servers a
person was on at the last sign-in.
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional, Set

import discord

from src.services.panel_service import PanelError, PanelService, _track
from src.services import seats
from src.services.bot_options import option
from src.services.song_rules import listeners_of, open_votes, propose, verdict, vote, votes_needed
from src.utils.tracks import visible_song
from src.utils.youtube import refused

QUEUE_SHOWN = 50


def _public(track: Any) -> Optional[Dict[str, Any]]:
    """A song without the ID of the person who asked for it."""
    entry = _track(track)
    if entry:
        entry.pop("requester")
    return entry


class MemberPanelService(PanelService):
    """The panel service with the actions for members and the limits for songs."""

    def __init__(self, bot: Any) -> None:
        super().__init__(bot)
        self._actions.update({
            "member-state": self._member_state,
            "member-lyrics": self._member_lyrics,
            "member-request": self._member_request,
            "member-vote": self._member_vote,
        })

    # ------------------------------------------------------------------ rules for songs
    async def _add(self, guild: discord.Guild, player: Any, tracks: List[Any], reason: str) -> int:
        rules = await self.bot.server_settings.song_rules(guild.id)
        tracks, too_long, _over = rules.pick(tracks, player.queue, 0, unlimited=True)
        if too_long and not tracks:
            raise PanelError("song_too_long")
        return await super()._add(guild, player, tracks, reason)

    # ------------------------------------------------------------------ who asks
    async def _open(self, guild: discord.Guild, data: Dict[str, Any], *, take_part: bool) -> discord.Member:
        """Return the member behind the request, or refuse it."""
        access = await self.bot.server_settings.member_access(guild.id)
        if access == "none":
            raise PanelError("members_off", 403)
        user_id = int(data.get("actorId") or 0)
        try:
            member = guild.get_member(user_id) or await guild.fetch_member(user_id)
        except discord.HTTPException as exc:
            raise PanelError("not_a_member", 403) from exc
        if take_part and access != "take_part":
            raise PanelError("members_look_only", 403)
        if seats.extras(self.bot):  # the bot in the channel of this person
            seats.take(self.bot.extras.pick(guild, getattr(self._seat_of(guild, user_id), "id", None)))
        return member

    @staticmethod
    def _seat_of(guild: discord.Guild, user_id: int) -> Any:
        """Return the voice channel this person is in."""
        return next((channel for channel in guild.voice_channels if user_id in getattr(channel, "voice_states", {})), None)

    async def _listeners_now(self, guild: discord.Guild, player: Any) -> Set[int]:
        channel = guild.get_channel(int(player.channel_id)) if player.channel_id else None
        return await listeners_of(self.bot, guild, channel, player) if channel else set()

    # ------------------------------------------------------------------ actions
    async def _member_state(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        member = await self._open(guild, data, take_part=False)
        user_id = int(data["actorId"])
        settings = self.bot.server_settings
        takes_part = await settings.member_access(guild.id) == "take_part"
        may_add = verdict(self.bot, guild.id, member, await settings.add_mode(guild.id))
        player = self._find(guild)
        state: Dict[str, Any] = {
            "server": guild.name if isinstance(guild.name, str) else "",
            "playing": False, "paused": False, "position": 0, "nowPlaying": None, "queue": [], "queueLength": 0,
            "inVoice": self._seat_of(guild, user_id) is not None, "listening": False,
            "mayRequest": takes_part and may_add != "dj", "requestByVote": may_add == "vote",
            "mayVote": takes_part, "skip": None, "votes": [],
        }
        if player is None or not getattr(player, "is_connected", False):
            return state
        listeners = await self._listeners_now(guild, player)
        needed = len(listeners) // 2 + 1
        state.update({
            "playing": visible_song(player) is not None,
            "paused": bool(player.paused),
            "position": int(player.position or 0) if player.current else 0,
            "nowPlaying": _public(visible_song(player)),
            "queue": [_public(track) for track in list(player.queue)[:QUEUE_SHOWN]],
            "queueLength": len(player.queue),
            "listening": user_id in listeners,
            "votes": [
                {"id": entry.id, "kind": entry.kind, "label": entry.label, "missing": max(0, needed - len(entry.votes & listeners)), "voted": user_id in entry.votes}
                for entry in open_votes(player).values()
            ],
        })
        if player.current and (await settings.skip_mode(guild.id) != "dj" or self.bot.dj_permissions.is_dj(guild.id, member)):
            voted_track, votes = player.fetch("skip_votes") or (None, None)
            votes = votes if voted_track is player.current and votes else set()
            needed = votes_needed(len(listeners), await option(self.bot, guild.id, "voteSkipPercent"))
            state["skip"] = {"missing": max(0, needed - len(votes & listeners)), "voted": user_id in votes}
        return state

    async def _member_lyrics(self, guild: discord.Guild, data: Dict[str, Any]) -> Dict[str, Any]:
        """The lyrics for the party view. Whoever may look may also sing along."""
        await self._open(guild, data, take_part=False)
        return await self._lyrics(guild, data)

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
