"""The queue is empty."""

from __future__ import annotations

import logging
from typing import Any, Dict

import lavalink
from lavalink.events import QueueEndEvent

from src.events.music.common import LAST_SONG_SECONDS
from src.services.bot_options import may_note
from src.services.lavalink.player import VectoPlayer
from src.utils.cards import card
from src.utils.i18n import t
from src.utils.part import Part
from src.utils.tone import say

logger = logging.getLogger(__name__)


class QueueEnd(Part):
    """The queue is empty."""

    @lavalink.listener(QueueEndEvent)
    async def on_queue_end(self, event: QueueEndEvent) -> None:
        """Notify the channel when the queue has been exhausted."""
        if not getattr(event, "player", None):
            return

        player: VectoPlayer = event.player  # type: ignore[assignment]
        if (panel := getattr(self.bot, "panel", None)) and await panel.rules.queue_ended(player):
            return  # what the server has written down goes before autoplay
        channel = self._channel(player)
        if not channel or player.fetch("quiz"):
            return
        self._cancel_fade_task(player.guild_id)

        profile_manager = getattr(self.bot, "profile_manager", None)
        settings_service = getattr(self.bot, "server_settings", None)
        autoplay = player.fetch("autoplay_enabled")
        if autoplay is None and profile_manager:
            autoplay = profile_manager.get(player.guild_id).autoplay
            player.store("autoplay_enabled", autoplay)
        if autoplay and await self._go_on_with_autoplay(player, channel, settings_service):
            return

        if not self._is_music_channel(channel) and await may_note(self.bot, player.guild_id):
            lang, factory = self._language_and_factory(channel)
            title = say(self.bot, player.guild_id, "That was the last song", lang)
            fades: Dict[str, Any] = {"delete_after": LAST_SONG_SECONDS} if await self._one_message(player) else {}
            try:
                await channel.send(view=card(factory.primary(title, t("Add more with `/play`.", lang))), silent=True, **fades)
            except Exception as exc:
                logger.error("Failed to send queue finished message: %s", exc)
        await self._emit_queue_event(
            player,
            "queue_finished",
            {
                "last_track": player.fetch("last_track_metadata"),
                "autoplay_active": False,
            },
        )
        await self._publish_queue_state(player, "queue_end")
        await self._record_compliance(
            player,
            "queue_finished",
            {"remaining": len(getattr(player, "queue", []))},
        )
        await self._record_analytics(
            player,
            "queue_finished",
            {"remaining": len(getattr(player, "queue", []))},
        )
