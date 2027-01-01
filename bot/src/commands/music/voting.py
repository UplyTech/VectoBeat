"""Counts the votes for skipping a song."""

from __future__ import annotations

from typing import Optional, Set

import discord
import lavalink

from src.commands.music.vote_view import VoteSkipView
from src.commands.shared.common import (
    MSG_GUILD_ONLY, MSG_MEMBER_UNKNOWN, MSG_NOTHING_PLAYING, MSG_NOT_CONNECTED, MSG_QUIZ,
)
from src.services.bot_options import option
from src.services.voting.votes import listeners_of
from src.services.voting.rules import votes_needed
from src.utils.cards import card, plain
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import Part
from src.utils.replies import send_short, short_answer


class Voting(Part):
    """Counts the votes for skipping a song."""

    async def vote_to_skip(self, inter: discord.Interaction, view: Optional[VoteSkipView] = None) -> None:
        """Count a vote from the command, or from the button of ``view``."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        current = player.current if player else None
        if view and current is not view.track:
            await self._vote_is_over(inter, view, factory)
            return
        if not player or not player.is_playing or not current or player.fetch("quiz"):
            message = MSG_QUIZ if current and player.is_playing else MSG_NOTHING_PLAYING if player else MSG_NOT_CONNECTED
            await short_answer(inter, message)
            return
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        if not isinstance(member, discord.Member):
            await short_answer(inter, MSG_MEMBER_UNKNOWN)
            return
        manager = self._dj_manager()
        if manager and manager.is_dj(inter.guild.id, member):
            await self._skip_by_vote(inter, player, current, view, action="skip")
            return
        if await self._skip_mode(inter) == "dj" and (error := self._require_dj(inter, strict=True)) is not None:
            await send_short(inter, error)
            return

        channel = inter.guild.get_channel(player.channel_id) if player.channel_id else None
        if member.id not in getattr(channel, "voice_states", {}):
            await short_answer(inter, "Join my voice channel to vote.")
            return
        listeners = await self._listeners(inter.guild, channel, player)  # type: ignore[arg-type]
        percent = await option(self.bot, inter.guild.id, "voteSkipPercent")

        # No awaits from here to the skip, so that two votes at the same time cannot skip two songs.
        voted_track, votes = player.fetch("skip_votes") or (None, None)
        if voted_track is not current:
            votes = set()
        if player.current is not current or votes is None:  # None: the player is already switching
            await self._vote_is_over(inter, view, factory)
            return
        repeated = member.id in votes
        votes.add(member.id)
        player.store("skip_votes", (current, votes))
        missing = votes_needed(len(listeners), percent) - len(votes & listeners)
        if missing <= 0:
            player.store("skip_votes", (current, None))
            try:
                await self._skip_by_vote(inter, player, current, view, action="voteskip")
            except Exception:
                player.store("skip_votes", (current, votes))
                raise
            return

        if repeated:
            # Private: nobody else has to know who has voted.
            voted = self._say(inter, "You have already voted.", lang)
            embed = factory.warning(self._say(inter, "Skip this song?", lang), f"{voted} {self._missing_votes(missing, lang)}")
            await inter.response.send_message(view=card(embed), ephemeral=True)
            return
        public_lang = language_for(inter, public=True)
        embed = EmbedFactory(inter.guild.id, public_lang).primary(
            self._say(inter, "Skip this song?", public_lang), f"**{current.title}**\n{self._missing_votes(missing, public_lang)}"
        )
        if view:
            await inter.response.edit_message(view=card(embed, view))
            return
        view = VoteSkipView(self, current, public_lang)
        view.origin = inter
        await inter.response.send_message(view=card(embed, view))

    @staticmethod
    def _missing_votes(missing: int, lang: str) -> str:
        return tn("{count} more vote is needed.", "{count} more votes are needed.", missing, lang)

    async def _vote_is_over(
        self, inter: discord.Interaction, view: Optional[VoteSkipView], factory: EmbedFactory
    ) -> None:
        """Tell the user that the song has changed, and remove the button if there is one."""
        if view:
            view.stop()
            await inter.response.edit_message(view=view.closed())
            embed = factory.warning(self._say(inter, "This song is already over.", factory.lang))
            await inter.followup.send(view=card(embed), ephemeral=True)
            return
        await short_answer(inter, "This song is already over.")

    async def _skip_by_vote(
        self,
        inter: discord.Interaction,
        player: lavalink.DefaultPlayer,
        current: lavalink.AudioTrack,
        view: Optional[VoteSkipView],
        *,
        action: str,
    ) -> None:
        """Skip and answer. Only a DJ who skips with the command gets a private answer, like with ``/skip``."""
        await player.skip()
        private = action == "skip" and not view
        factory = EmbedFactory(player.guild_id, language_for(inter, public=not private))
        embed = self._skipped_embed(player, factory, current, self._say(inter, "Skipped", factory.lang))
        if view:
            view.stop()
            await inter.response.edit_message(view=card(embed))
        else:
            await inter.response.send_message(view=card(embed), ephemeral=private)
        await self._after_skip(inter, player, current, action=action)

    async def _listeners(
        self,
        guild: discord.Guild,
        channel: discord.VoiceChannel | discord.StageChannel,
        player: lavalink.DefaultPlayer,
    ) -> Set[int]:
        """Return the IDs of the people in the voice channel."""
        return await listeners_of(self.bot, guild, channel, player)
