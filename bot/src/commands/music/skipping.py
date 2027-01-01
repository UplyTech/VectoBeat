"""The commands /skip and /voteskip."""

from __future__ import annotations

import asyncio
from typing import Optional

import discord
import lavalink
from discord import app_commands

from src.commands.music.common import SETTINGS_LOOKUP_SECONDS
from src.utils.cards import card
from src.utils.command_topics import PLAYING, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import t, tn
from src.utils.part import CommandPart


class Skipping(CommandPart):
    """The commands /skip and /voteskip."""

    async def _skip_mode(self, inter: discord.Interaction) -> str:
        """Return the server's rule for skipping. Without an answer in time the DJ roles decide."""
        service = self._settings_service()
        if not service or not inter.guild:
            return "auto"
        lookup = asyncio.ensure_future(service.skip_mode(inter.guild.id))
        try:
            # Shielded: a slow answer still reaches the cache and counts for the next skip.
            return await asyncio.wait_for(asyncio.shield(lookup), SETTINGS_LOOKUP_SECONDS)
        except Exception as exc:
            lookup.add_done_callback(lambda done: done.cancelled() or done.exception())
            bot_logger = getattr(self.bot, "logger", None)
            if bot_logger:
                bot_logger.warning("Could not read who may skip in guild %s: %r", inter.guild.id, exc)
            return "auto"

    @app_commands.command(name="skip", description="Skip the current song.",
                          extras=about(topic=PLAYING, place=2, words="next nächster nächstes weiter überspringen"))
    async def skip(self, inter: discord.Interaction) -> None:
        """Skip the active track, or count a vote if the server has chosen that."""
        mode = await self._skip_mode(inter)
        if mode == "vote":
            await self.vote_to_skip(inter)
            return
        factory, player = await self._prepare_dj_command(inter, check_playing=True, rule=mode)
        if not factory or not player:
            return
        current = getattr(player, "current", None)
        await player.skip()
        await inter.response.send_message(view=card(self._skipped_embed(player, factory, title=self._say(inter, "Skipped", factory.lang))), ephemeral=True)
        await self._after_skip(inter, player, current)

    @staticmethod
    def _skipped_embed(
        player: lavalink.DefaultPlayer, factory: EmbedFactory, track: Optional[lavalink.AudioTrack] = None, title: Optional[str] = None
    ) -> discord.Embed:
        embed = factory.primary(title or t("Skipped", factory.lang), f"**{track.title}**" if track else None)
        remaining = tn("{count} song", "{count} songs", len(player.queue), factory.lang)
        embed.add_field(name=t("Queue", factory.lang), value=remaining, inline=True)
        return embed

    async def _after_skip(
        self,
        inter: discord.Interaction,
        player: lavalink.DefaultPlayer,
        current: Optional[lavalink.AudioTrack],
        *,
        action: str = "skip",
    ) -> None:
        """Record a skipped song everywhere."""
        details = f"{current.title} — {current.author}" if current else None
        await self._log_dj_action(inter, action, details=details)
        await self._emit_queue_event(inter, event="skip", track=current)
        await self._publish_queue_state(player, "skip")
        await self._apply_automation_rules(inter.guild.id, player, "skip")
        await self._record_compliance(inter.guild.id, "skip", {"track": self._track_payload(current)})
        await self._record_analytics(
            inter.guild.id,
            "skip",
            {"remaining": len(player.queue)},
        )

    @app_commands.command(name="voteskip", description="Vote to skip the current song.",
                          extras=about(topic=PLAYING, place=3, words="vote abstimmen abstimmung"))
    async def voteskip(self, inter: discord.Interaction) -> None:
        """Skip once enough listeners want to, usually more than half. DJs and admins skip at once."""
        await self.vote_to_skip(inter)
