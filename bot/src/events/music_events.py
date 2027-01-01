"""Music related event listeners used to broadcast playback updates."""

from __future__ import annotations

import asyncio
import logging
from typing import Any, Dict, Optional, Tuple, cast

import discord
import lavalink
from discord.ext import commands
from lavalink.events import TrackEndEvent, TrackStuckEvent, TrackExceptionEvent
from lavalink.server import EndReason

from src.events.music.autoplay import AutoplayGoesOn
from src.events.music.ending import QueueEnd
from src.events.music.reporting import MusicReporting
from src.events.music.sound import MusicSound
from src.events.music.start_steps import StartSteps
from src.events.music.starting import TrackStart
from src.services.bot_options import option
from src.services.lavalink.player import VectoPlayer
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language

logger = logging.getLogger(__name__)

class MusicEvents(MusicReporting, MusicSound, TrackStart, StartSteps, QueueEnd, AutoplayGoesOn, commands.Cog):
    """React to Lavalink events and emit informative embeds."""

    def __init__(self, bot: commands.Bot) -> None:
        from src.main import VectoBeat
        self.bot: VectoBeat = cast(Any, bot)
        self._fade_tasks: Dict[Any, asyncio.Task] = {}
        if getattr(self.bot, "lavalink", None):
            self.bot.lavalink.add_event_hooks(self)
        self._queue_copilot = getattr(bot, "queue_copilot", None)

    def _channel(self, player: VectoPlayer) -> Optional[discord.abc.Messageable]:
        """Find the message channel associated with a Lavalink player."""
        session = getattr(self.bot, "session", None)
        if session and (channel := session.messages.channel_for(player)):
            return channel
        channel_id = getattr(player, "text_channel_id", None)
        if not channel_id:
            return None
        guild = self.bot.get_guild(player.guild_id)
        if not guild:
            return None
        channel = guild.get_channel(channel_id)
        if isinstance(channel, discord.abc.Messageable):
            return channel
        return None

    def _is_music_channel(self, channel: Any) -> bool:
        """The music channel stays tidy, the player message there says enough."""
        session = getattr(self.bot, "session", None)
        return bool(session and session.messages.is_music_channel(channel.guild, channel))

    async def _one_message(self, player: VectoPlayer) -> bool:
        """Return whether the server wants one player message and nothing else."""
        return bool(getattr(self.bot, "session", None)) and await option(self.bot, player.guild_id, "playerMessage") == "one"

    def _language_and_factory(self, channel: discord.abc.Messageable) -> Tuple[str, EmbedFactory]:
        """Return the language and the embed factory for messages in this channel."""
        guild = channel.guild if isinstance(channel, discord.abc.GuildChannel) else None
        lang = guild_language(self.bot, guild)
        return lang, EmbedFactory(guild.id if guild else None, lang)

    @lavalink.listener(TrackStuckEvent)
    async def on_track_stuck(self, event: TrackStuckEvent) -> None:
        if not getattr(event, "player", None):
            return
        # What happens now is up to the player, see lavalink_service.py and trouble_service.py.
        logger.warning("Track stuck: %s", event.track.title)

    @lavalink.listener(TrackExceptionEvent)
    async def on_track_exception(self, event: TrackExceptionEvent) -> None:
        if not getattr(event, "player", None):
            return
        logger.error("Track exception: %s", event.message)

    @lavalink.listener()
    async def on_track_end(self, event: TrackEndEvent) -> None:
        """Note load failures. The people in the channel hear about them from trouble_service.py."""
        if not isinstance(event, TrackEndEvent) or not getattr(event, "player", None):
            return
        player: VectoPlayer = event.player  # type: ignore[assignment]
        self._cancel_fade_task(player.guild_id)

        if event.reason is EndReason.LOAD_FAILED:
            track = event.track
            track_payload = None
            if track:
                track_payload = {
                    "title": getattr(track, "title", None),
                    "author": getattr(track, "author", None),
                    "identifier": getattr(track, "identifier", None),
                }
            await self._incident_alert(
                player.guild_id,
                "Playback failed to load a track.",
                priority=True,
                track=track_payload,
            )
            await self._record_compliance(
                player,
                "track_load_failed",
                {"track": track_payload},
            )
            await self._record_analytics(
                player,
                "track_load_failed",
                {"track": track_payload},
            )


async def setup(bot: commands.Bot) -> None:
    """Register the cog with the bot."""
    await bot.add_cog(MusicEvents(bot))
