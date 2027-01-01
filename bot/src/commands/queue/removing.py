"""Takes songs out of the queue."""

from __future__ import annotations

import discord
import lavalink
from discord import app_commands

from src.commands.queue.common import MSG_GUILD_ONLY, MSG_NO_SUCH_POSITION, MSG_QUEUE_EMPTY, track_str
from src.utils.cards import card
from src.utils.command_topics import QUEUE, about
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import CommandPart
from src.utils.replies import short_answer


class Removing(CommandPart):
    """Takes songs out of the queue."""

    @staticmethod
    def _take_out(player: lavalink.DefaultPlayer, track: lavalink.AudioTrack) -> bool:
        """Remove this very song. It may have been played or removed since the vote began."""
        index = next((i for i, entry in enumerate(player.queue) if entry is track), None)
        if index is None:
            return False
        player.queue.pop(index)
        return True

    @app_commands.command(name="remove", description="Remove a song from the queue.",
                          extras=about(topic=QUEUE, place=4, words="delete entfernen löschen", example="3"))
    @app_commands.describe(index="Position in the queue, 1 is the next song")
    async def remove(self, inter: discord.Interaction, index: app_commands.Range[int, 1, 9999]) -> None:
        """Remove a track from the queue by its displayed index."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_remove"):
            return
        if not inter.guild:
            await inter.response.send_message(view=card(factory.error(t(MSG_GUILD_ONLY, lang))), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or not player.queue:
            await short_answer(inter, MSG_QUEUE_EMPTY)
            return

        idx = index - 1
        if not 0 <= idx < len(player.queue):
            await short_answer(inter, MSG_NO_SUCH_POSITION)
            return

        if decision == "vote":
            wanted = player.queue[idx]
            label = t("Remove {song}", language_for(inter, public=True), song=track_str(wanted))
            await self._ask_to_sort(inter, player, "remove", label, lambda: self._take_out(player, wanted))
            return

        removed = player.queue.pop(idx)
        embed = factory.success(t("Removed", lang), track_str(removed))
        embed.add_field(name=t("Queue", lang), value=self._queue_summary(player, lang), inline=False)
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:remove", details=track_str(removed))
        await self._publish_queue_state(inter.guild.id, player, "queue_remove", {"index": idx})
        await self._apply_automation_rules(inter.guild.id, player, "remove")
        await self._record_compliance(
            inter.guild.id,
            "queue_remove",
            {"index": idx, "track": track_str(removed)},
        )
        await self._record_analytics(
            inter.guild.id,
            "queue_remove",
            {"index": idx, "remaining": len(player.queue)},
        )

    @app_commands.command(name="clear", description="Empty the queue. The current song keeps playing.")
    async def clear(self, inter: discord.Interaction) -> None:
        """Remove every queued track without affecting the currently playing track."""
        lang = language_for(inter)
        factory = EmbedFactory(inter.guild.id if inter.guild else None, lang)
        if inter.guild and not await self._throttle_command(inter, "queue_clear"):
            return
        if not inter.guild:
            await inter.response.send_message(view=card(factory.error(t(MSG_GUILD_ONLY, lang))), ephemeral=True)
            return
        if (decision := await self._may_sort(inter)) is None:
            return

        player = await self._player(inter.guild)
        if not player or not player.queue:
            await short_answer(inter, "The queue is already empty.")
            return

        if decision == "vote":
            await self._ask_to_sort(inter, player, "clear", t("Empty the queue", language_for(inter, public=True)), player.queue.clear)
            return

        cleared = len(player.queue)
        player.queue.clear()
        embed = factory.success(
            t("Queue emptied", lang), tn("{count} song removed.", "{count} songs removed.", cleared, lang)
        )
        await inter.response.send_message(view=card(embed), ephemeral=True)
        await self._log_dj_action(inter, "queue:clear", details=f"{cleared} ♪")
        await self._publish_queue_state(inter.guild.id, player, "queue_clear", {"removed": cleared})
        await self._apply_automation_rules(inter.guild.id, player, "clear")
        await self._record_compliance(inter.guild.id, "queue_clear", {"removed": cleared})
        await self._record_analytics(
            inter.guild.id,
            "queue_clear",
            {"removed": cleared},
        )
