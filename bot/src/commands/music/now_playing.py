"""Shows the song that is playing."""

from __future__ import annotations

from typing import Optional

import discord
import lavalink
from discord import app_commands

from src.commands.shared.common import MSG_GUILD_ONLY, MSG_NOTHING_PLAYING
from src.utils.cards import card, plain
from src.utils.command_topics import PLAYING, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart
from src.utils.replies import short_answer
from src.utils.time import ms_to_clock
from src.utils.tracks import LOOP_NAMES


class NowPlaying(CommandPart):
    """Shows the song that is playing."""

    def _requester_name(self, track: lavalink.AudioTrack, lang: str) -> Optional[str]:
        """Return who asked for the song. The bot keeps no members in memory, so Discord fills in the name."""
        requester_id = getattr(track, "requester", None)
        if not requester_id:
            return None
        return t("Autoplay", lang) if requester_id == getattr(self.bot.user, "id", None) else f"<@{int(requester_id)}>"

    @staticmethod
    def _progress_bar(position: int, duration: int, length: int = 24) -> str:
        """Render a textual progress bar used in now playing embeds."""
        if duration <= 0:
            return "▫" * length
        ratio = max(0.0, min(position / duration, 1.0))
        filled = int(ratio * length)
        bar = "▬" * filled
        if filled < length:
            bar += "🔘"
            bar += "▬" * (length - filled - 1)
        return bar

    def _up_next_block(self, player: lavalink.DefaultPlayer, lang: str, limit: int = 5) -> str:
        """Return a formatted ``Up next`` list for embeds."""
        if not player.queue:
            return t("The queue is empty.", lang)
        lines = []
        for idx, track in enumerate(player.queue[:limit], start=1):
            duration = ms_to_clock(track.duration or 0)
            lines.append(f"`{idx}` {track.title} — {duration}")
        if len(player.queue) > limit:
            lines.append(t("… and {count} more", lang, count=len(player.queue) - limit))
        return "\n".join(lines)

    def _build_nowplaying_embed(
        self,
        player: lavalink.DefaultPlayer,
        guild: Optional[discord.Guild],
        factory: EmbedFactory,
    ) -> Optional[discord.Embed]:
        """Create a rich embed representing the currently playing track."""
        lang = factory.lang
        track = getattr(player, "current", None)
        if not track:
            return None

        progress_ms = player.position
        duration_ms = track.duration or 1
        progress = ms_to_clock(progress_ms)
        duration = ms_to_clock(duration_ms)
        bar = self._progress_bar(progress_ms, duration_ms)
        loop_state = t(LOOP_NAMES.get(getattr(player, "loop", 0), LOOP_NAMES[0]), lang)

        embed = factory.track_card(
            title=track.title,
            author=track.author,
            duration=duration,
            url=track.uri,
            requester=self._requester_name(track, lang),
            thumbnail=getattr(track, "artwork_url", None),
            footer_extra=f"{bar} • {progress} / {duration}",
        )
        embed.add_field(name=t("Source", lang), value=f"`{getattr(track, 'source_name', '–')}`", inline=True)
        embed.add_field(name=t("Volume", lang), value=f"`{player.volume}%`", inline=True)
        embed.add_field(name=t("Repeat", lang), value=loop_state, inline=True)
        waiting = tn("{count} song", "{count} songs", len(player.queue), lang)
        embed.add_field(name=t("Queue", lang), value=waiting, inline=True)
        status = t("⏸️ Paused", lang) if player.paused else t("🎶 Playing", lang)
        embed.add_field(name=t("Status", lang), value=status, inline=True)
        embed.add_field(name=t("Up next", lang), value=self._up_next_block(player, lang), inline=False)

        lyrics_service = getattr(self.bot, "lyrics_service", None)
        if lyrics_service:
            lyrics_payload = player.fetch("lyrics_payload")
            if lyrics_payload:
                snippet = lyrics_service.snippet(lyrics_payload, position_ms=progress_ms, lang=lang)
                if snippet:
                    embed.add_field(name=t("Lyrics", lang), value=snippet, inline=False)
        return embed

    @app_commands.command(name="nowplaying", description="Show the current song. The message updates itself.",
                          extras=about(topic=PLAYING, place=1, words="current title running aktuell läuft titel player"))
    async def nowplaying(self, inter: discord.Interaction) -> None:
        """Put the player at the bottom of this channel."""
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, language_for(inter))), ephemeral=True)
            return
        player = self.bot.lavalink.player_manager.get(inter.guild.id)
        if not player or not player.is_playing or not player.current or player.fetch("quiz"):
            await short_answer(inter, MSG_NOTHING_PLAYING)
            return
        session = self._session()
        if session and await session.messages.show(player, inter.channel, inter):
            return
        embed = self._build_nowplaying_embed(player, inter.guild, EmbedFactory(inter.guild.id, language_for(inter, public=True)))
        if embed:
            await inter.response.send_message(view=card(embed))
