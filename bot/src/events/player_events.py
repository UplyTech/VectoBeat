"""Tells the session service what happens to the music, and keeps the buttons working after a restart."""

from __future__ import annotations

import asyncio
from typing import Any

import discord
import lavalink
from discord.ext import commands
from lavalink.events import QueueEndEvent, TrackStartEvent

from src.services import seats
from src.services.volume_service import by_people
from src.utils.language_files import ENGLISH
from src.views.evening_view import SaveEvening
from src.views.offer_view import OfferButton
from src.views.player_view import PlayerControls

# Autoplay looks for the next song at the same time.
QUEUE_END_SECONDS = 4.0


class PlayerEvents(commands.Cog):
    def __init__(self, bot: Any) -> None:
        self.bot = bot

    async def cog_load(self) -> None:
        # One view answers for the buttons of every player message, whenever it was sent.
        self.bot.add_view(PlayerControls(self.bot, ENGLISH))
        self.bot.add_dynamic_items(SaveEvening, OfferButton)
        client = getattr(self.bot, "lavalink", None)
        if client:
            client.add_event_hooks(self)

    @lavalink.listener(TrackStartEvent)
    async def on_track_start(self, event: TrackStartEvent) -> None:
        await self.bot.session.started(event.player, event.track)

    @lavalink.listener(QueueEndEvent)
    async def on_queue_end(self, event: QueueEndEvent) -> None:
        await asyncio.sleep(QUEUE_END_SECONDS)
        if event.player.current is None:
            await self.bot.session.queue_ended(event.player)

    @commands.Cog.listener()
    async def on_voice_state_update(self, member: discord.Member, before: discord.VoiceState, after: discord.VoiceState) -> None:
        """Somebody came, went or changed over."""
        if before.channel == after.channel:
            return
        guild = member.guild
        if after.channel is not None and not member.bot:
            await self.bot.initiative.somebody_joined(guild, after.channel)
            chooser = self.bot.extras if seats.extras(self.bot) else None
            with seats.acting(chooser.in_channel(guild.id, after.channel.id)[1] if chooser else None):
                self.bot.session.later(self.bot.panel.rules.joined(guild, after.channel, member.id))
        for seat in seats.seats_on(self.bot, guild.id):
            with seats.acting(seat):
                await self._moved(member, before, after)

    async def _moved(self, member: discord.Member, before: discord.VoiceState, after: discord.VoiceState) -> None:
        """The same for one of the bots: did it concern the channel it is in?"""
        guild = member.guild
        own = seats.own_id(self.bot)
        if member.id == own and after.channel is None:
            await self.bot.session.gone(guild.id)
            return
        player = self.bot.lavalink.player_manager.get(guild.id)
        if player is None:
            return
        if member.id != own:
            if str(player.channel_id) not in (str(getattr(before.channel, "id", "")), str(getattr(after.channel, "id", ""))):
                return
            # Discord says here whether it is a bot, so nobody has to be asked.
            player.store("bot_accounts", {**(player.fetch("bot_accounts") or {}), member.id: member.bot})
        await self.bot.session.empty.check(guild.id)
        if player.is_connected and await by_people(self.bot, guild, player):
            self.bot.session.changed(guild.id)

    @commands.Cog.listener()
    async def on_app_command_completion(self, inter: discord.Interaction, _command: Any) -> None:
        """Every command may have changed what the player shows. If it did not, nothing is sent."""
        if inter.guild:
            self.bot.session.changed(inter.guild.id)


async def setup(bot: Any) -> None:
    await bot.add_cog(PlayerEvents(bot))
