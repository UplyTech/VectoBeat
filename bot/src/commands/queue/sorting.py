"""Who may change the order of the queue."""

from __future__ import annotations

from typing import Any, Callable, Dict, Optional

import discord
import lavalink

from src.services.song_rules import ask_listeners
from src.services.voting.rules import mode_of, verdict
from src.utils.part import Part
from src.utils.replies import send_short


class Sorting(Part):
    """Who may change the order of the queue."""

    async def _publish_queue_state(
        self,
        guild_id: int,
        player: Optional[lavalink.DefaultPlayer],
        reason: str,
        metadata: Optional[Dict[str, Any]] = None,
    ) -> None:
        service = self._queue_sync_service()
        if service and player:
            await service.publish_state(guild_id, player, reason, metadata=metadata)

    async def _may_sort(self, inter: discord.Interaction, *, votes: bool = True) -> Optional[str]:
        """Return ``yes`` or ``vote``. Anybody else gets an answer and ``None`` is returned."""
        mode = await mode_of(self.bot, inter.guild.id, "sort")
        member = inter.guild.get_member(inter.user.id) if isinstance(inter.user, discord.User) else inter.user
        decision = "dj"
        if self._dj_manager() and isinstance(member, discord.Member):
            decision = verdict(self.bot, inter.guild.id, member, mode)
        if decision == "yes" or (decision == "vote" and votes):
            return decision
        if (error := self._require_dj(inter, strict=mode in ("dj", "vote"))) is None:
            return "yes"
        await send_short(inter, error)
        return None

    async def _ask_to_sort(
        self, inter: discord.Interaction, player: lavalink.DefaultPlayer, action: str, label: str, change: Callable[[], None]
    ) -> None:
        """Let the listeners decide on a change to the queue."""
        async def run() -> None:
            change()
            await self._log_dj_action(inter, f"queue:{action}", details=label)
            await self._publish_queue_state(inter.guild.id, player, f"queue_{action}")

        await ask_listeners(self.bot, inter, player, "sort", label, run)

    async def _player(self, guild: discord.Guild) -> Optional[lavalink.DefaultPlayer]:
        """Fetch the guild-specific Lavalink player instance."""
        player = self.bot.lavalink.player_manager.get(guild.id)
        await self._apply_player_region(guild.id, player)
        return player
