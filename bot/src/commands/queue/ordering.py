"""Shuffles and moves songs."""

from __future__ import annotations

import secrets

import discord
from discord import app_commands

from src.commands.queue.common import MSG_GUILD_ONLY, MSG_NO_SUCH_POSITION, MSG_QUEUE_EMPTY, track_str
from src.utils.cards import card
from src.utils.command_topics import QUEUE, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t
from src.utils.part import CommandPart
from src.utils.replies import short_answer


def shuffle_tracks(tracks: list) -> None:
    for i in range(len(tracks) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        tracks[i], tracks[j] = tracks[j], tracks[i]


class Ordering(CommandPart):
    """Shuffles and moves songs."""

    @app_commands.command(name="shuffle", description="Shuffle the songs in the queue.",
                          extras=about(topic=QUEUE, place=2, words="random mix zufall mischen"))
    async def shuffle(self, inter: discord.Interaction) -> None:
        """Shuffle the current queue order."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_shuffle"):
            return
        if not inter.guild:
            await inter.response.send_message(view=card(factory.error(t(MSG_GUILD_ONLY, lang))), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or len(player.queue) < 2:
            await short_answer(inter, "The queue needs at least 2 songs for this.")
            return

        if decision == "vote":
            label = t("Shuffle the queue", language_for(inter, public=True))
            await self._ask_to_sort(inter, player, "shuffle", label, lambda: shuffle_tracks(player.queue))
            return

        shuffle_tracks(player.queue)
        embed = factory.primary(t("Queue shuffled", lang))
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:shuffle", details=f"{len(player.queue)} ♪")
        await self._publish_queue_state(inter.guild.id, player, "queue_shuffle")
        await self._apply_automation_rules(inter.guild.id, player, "shuffle")
        await self._record_compliance(inter.guild.id, "queue_shuffle", {"size": len(player.queue)})
        await self._record_analytics(
            inter.guild.id,
            "queue_shuffle",
            {"size": len(player.queue)},
        )

    @app_commands.command(name="move", description="Move a song to another place in the queue.",
                          extras=about(topic=QUEUE, place=3, words="order sort verschieben sortieren"))
    @app_commands.describe(src="Position of the song", dest="New position")
    async def move(
        self,
        inter: discord.Interaction,
        src: app_commands.Range[int, 1, 9999],
        dest: app_commands.Range[int, 1, 9999],
    ) -> None:
        """Reorder a track within the queue."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_move"):
            return
        if not inter.guild:
            error_embed = factory.error(t(MSG_GUILD_ONLY, lang))
            await inter.response.send_message(view=card(error_embed), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or not player.queue:
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        src_idx = src - 1
        dest_idx = dest - 1
        if not (0 <= src_idx < len(player.queue) and 0 <= dest_idx < len(player.queue)):
            await short_answer(inter, MSG_NO_SUCH_POSITION)
            return

        if decision == "vote":
            wanted = player.queue[src_idx]
            label = t("Move {song} to place {place}", language_for(inter, public=True), song=track_str(wanted), place=dest)

            def move_it() -> None:
                if self._take_out(player, wanted):
                    player.queue.insert(min(dest_idx, len(player.queue)), wanted)

            await self._ask_to_sort(inter, player, "move", label, move_it)
            return

        track = player.queue.pop(src_idx)
        player.queue.insert(dest_idx, track)
        embed = factory.success(t("Moved", lang), f"`{src}` → `{dest}`")
        embed.add_field(name=t("Song", lang), value=track_str(track), inline=False)
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:move", details=f"{src}->{dest} {track.title}")
        await self._publish_queue_state(inter.guild.id, player, "queue_move", {"from": src, "to": dest})
        await self._apply_automation_rules(inter.guild.id, player, "move")
        await self._record_compliance(
            inter.guild.id,
            "queue_move",
            {"from": src, "to": dest, "track": track_str(track)},
        )
        await self._record_analytics(
            inter.guild.id,
            "queue_move",
            {"from": src, "to": dest},
        )
