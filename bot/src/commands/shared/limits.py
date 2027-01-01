"""Keeps commands within the queue limit and the pace of the server."""

from __future__ import annotations

from typing import Any, Dict, Optional

import discord
import lavalink

from src.services.server_settings.states import QueueCapacity
from src.utils.cards import card
from src.utils.embeds import EmbedFactory
from src.utils.i18n import language_for, t, tn
from src.utils.part import Part


class Limits(Part):
    """Keeps commands within the queue limit and the pace of the server."""

    async def _apply_player_region(self, guild_id: int, player: Optional[lavalink.DefaultPlayer]) -> None:
        if not player:
            return
        settings = self._settings_service()
        manager = getattr(self.bot, "lavalink_manager", None)
        if not settings or not manager:
            return
        try:
            region = await settings.lavalink_region(guild_id)
        except Exception:
            region = "auto"
        await manager.route_player(player, region)

    async def _throttle_command(self, inter: discord.Interaction, bucket: str) -> bool:
        service = self._command_throttle_service()
        if not service or not inter.guild:
            return True
        allowed, retry_after = await service.allow(inter.guild.id, bucket)
        if allowed:
            return True
        lang = language_for(inter)
        message = EmbedFactory(inter.guild.id, lang).warning(
            t("Too many commands at once", lang),
            tn("Please try again in {count} second.", "Please try again in {count} seconds.", int(retry_after), lang),
        )
        if inter.response.is_done():
            await inter.followup.send(view=card(message), ephemeral=True)
        else:
            await inter.response.send_message(view=card(message), ephemeral=True)
        await self._record_automation_action(
            inter.guild.id,
            action="command_throttled",
            origin=bucket,
            metadata={"command": bucket, "retryAfter": float(retry_after or 0)},
            category="throttle",
        )
        return False

    @staticmethod
    def _automation_description(action: str, origin: str, metadata: Dict[str, Any]) -> str:
        if action == "queue_trim":
            removed = int(metadata.get("removed") or 0)
            return f"Removed {removed} duplicate track(s) during {origin}."
        if action == "auto_restart":
            queue_length = metadata.get("queueLength")
            return f"Restarted playback automatically via {origin} ({queue_length} track(s) queued)."
        if action == "command_throttled":
            retry = metadata.get("retryAfter", 0)
            command = metadata.get("command") or origin
            return f"Throttled `{command}` for {int(retry)}s to protect shard capacity."
        return f"Automation recorded {action} via {origin}."

    async def _guard_queue_capacity(
        self, guild_id: int, existing: int, to_add: int
    ) -> tuple[bool, Optional[QueueCapacity]]:
        service = self._settings_service()
        if not service:
            return True, None
        capacity = await service.check_queue_capacity(
            guild_id,
            existing_tracks=existing,
            tracks_to_add=to_add,
        )
        return capacity.allowed, capacity

    @staticmethod
    def _queue_limit_message(capacity: QueueCapacity, lang: str) -> str:
        if capacity.remaining <= 0:
            return t(
                "The queue is full, it holds up to {limit} songs. Remove some songs or switch to a bigger plan.",
                lang,
                limit=capacity.limit,
            )
        return tn(
            "There is only room for {count} more song, the queue holds up to {limit}. "
            "Add fewer songs or switch to a bigger plan.",
            "There is only room for {count} more songs, the queue holds up to {limit}. "
            "Add fewer songs or switch to a bigger plan.",
            capacity.remaining,
            lang,
            limit=capacity.limit,
        )
