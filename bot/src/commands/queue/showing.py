"""The commands that show the queue."""

from __future__ import annotations

from typing import List, Optional

import discord
import lavalink
from discord import app_commands

from src.commands.queue.common import MSG_GUILD_ONLY, MSG_QUEUE_EMPTY, track_str
from src.utils.cards import card, plain
from src.utils.command_topics import QUEUE, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.pagination import EmbedPaginator
from src.utils.part import CommandPart
from src.utils.replies import short_answer
from src.utils.time import ms_to_clock
from src.utils.tracks import LOOP_NAMES, visible_song


class Showing(CommandPart):
    """The commands that show the queue."""

    @app_commands.command(name="queue", description="Show the songs in the queue.",
                          extras=about(topic=QUEUE, place=1, words="upcoming list warteschlange liste reihenfolge"))
    async def queue(self, inter: discord.Interaction) -> None:
        """Display the queue using an embed paginator."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            error_embed = factory.error(t(MSG_GUILD_ONLY, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or (not player.queue and not player.current):
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        items: List[str] = []
        if current := visible_song(player):
            items.append(f"**{t('Now', lang)}** {track_str(current)}")
        items.extend(track_str(track) for track in player.queue)

        paginator = EmbedPaginator(
            entries=items,
            per_page=10,
            guild_id=inter.guild.id if inter.guild else None,
            lang=lang,
        )
        embed = paginator.make_embed()
        embed.description = "\n".join(items[:10])
        summary_text = self._queue_summary(player, lang)
        footer_text = embed.footer.text if embed.footer else None
        footer_icon = getattr(embed.footer, "icon_url", None) if embed.footer else None
        if footer_text:
            embed.set_footer(text=f"{footer_text} • {summary_text}", icon_url=footer_icon)
        else:
            embed.set_footer(text=summary_text, icon_url=None)
        await inter.response.send_message(view=card(embed, paginator), ephemeral=True)

    @app_commands.command(name="queueinfo", description="Show how long the queue is and what comes next.")
    async def queueinfo(self, inter: discord.Interaction) -> None:
        """Return a concise summary of the queue including statistics."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if not inter.guild:
            await inter.response.send_message(view=plain(t(MSG_GUILD_ONLY, lang)), ephemeral=True)
            return

        player = await self._player(inter.guild)
        if not player or (not player.queue and not player.current):
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        total_tracks = len(player.queue)
        total_duration = sum(track.duration or 0 for track in player.queue)

        embed = factory.primary(t("Queue", lang))
        if current := visible_song(player):
            embed.add_field(name=t("Now", lang), value=track_str(current), inline=False)
            total_duration += max((current.duration or 0) - player.position, 0)
        embed.add_field(name=t("Songs", lang), value=f"`{total_tracks}`", inline=True)
        embed.add_field(name=t("Total length", lang), value=f"`{ms_to_clock(total_duration)}`", inline=True)
        repeat = t(LOOP_NAMES.get(getattr(player, "loop", 0), LOOP_NAMES[0]), lang)
        embed.add_field(name=t("Repeat", lang), value=repeat, inline=True)
        embed.add_field(name=t("Volume", lang), value=f"`{player.volume}%`", inline=True)

        upcoming = self._upcoming_block(player, lang)
        if upcoming:
            embed.add_field(name=t("Up next", lang), value=upcoming, inline=False)

        await inter.response.send_message(view=card(embed), ephemeral=True)

    def _upcoming_block(self, player: lavalink.DefaultPlayer, lang: str, limit: int = 10) -> Optional[str]:
        """Render a formatted block for the next upcoming tracks."""
        if not player.queue:
            return None
        lines = []
        for idx, track in enumerate(player.queue[:limit], start=1):
            lines.append(f"`{idx}` {track.title} — {ms_to_clock(track.duration)}")
        if len(player.queue) > limit:
            lines.append(t("… and {count} more", lang, count=len(player.queue) - limit))
        return "\n".join(lines)
