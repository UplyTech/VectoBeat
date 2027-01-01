"""Autoplay: goes on with a fitting song when the queue is empty."""

from __future__ import annotations

import logging
from typing import Any

import lavalink

from src.events.music.autoplay_song import AutoplaySong
from src.services.bot_options import may_note
from src.utils.cards import card
from src.utils.i18n import t

logger = logging.getLogger(__name__)

class AutoplayGoesOn(AutoplaySong):
    """Goes on with a fitting song when the queue is empty."""

    async def _go_on_with_autoplay(self, player: lavalink.DefaultPlayer, channel: Any, settings_service: Any) -> bool:
        """Return whether the end of the queue is dealt with."""
        plan_label = "current"
        if settings_service:
            ai_allowed = await settings_service.allows_ai_recommendations(player.guild_id)
            plan_label = (await settings_service.tier(player.guild_id)).capitalize() or "Pro"
        else:
            ai_allowed = True
        if not ai_allowed:
            if await may_note(self.bot, player.guild_id):
                lang, factory = self._language_and_factory(channel)
                try:
                    await channel.send(
                        view=card(factory.warning(
                            t("Autoplay is part of the Pro plan", lang),
                            t("You can change the plan of this server in the Control Panel.", lang),
                        )),
                        silent=True,
                    )
                except Exception as exc:
                    logger.error("Failed to send autoplay tier warning: %s", exc)
            await self._moderator_alert(
                player.guild_id,
                "Autoplay blocked because the current plan does not include AI recommendations.",
                tier=plan_label,
            )
            return True

        song = await self._find_autoplay_song(player)
        if not song:
            return False
        if settings_service:
            song = await self._allowed_autoplay_song(player, song, settings_service)
            if not song:
                return True
        player.add(requester=getattr(self.bot.user, "id", 0), track=song)  # type: ignore
        try:
            await player.play()
        except Exception as exc:  # pragma: no cover - lavalink behaviour
            logger.error("Failed to start autoplay track: %s", exc)
            return False
        await self._tell_about_autoplay(player, channel, song)
        return True

    async def _tell_about_autoplay(self, player: lavalink.DefaultPlayer, channel: Any, song: lavalink.AudioTrack) -> None:
        lang, factory = self._language_and_factory(channel)
        bot_logger = getattr(self.bot, "logger", None)
        if bot_logger:
            bot_logger.info(
                "Autoplay queued '%s' (%s) for guild %s",
                getattr(song, "title", "Unknown"),
                getattr(song, "identifier", "unknown"),
                player.guild_id,
            )
        # The player message names the song and says "Autoplay", so one message is enough.
        if not await self._one_message(player) and await may_note(self.bot, player.guild_id):
            try:
                await channel.send(
                    view=card(factory.primary(
                        t("Autoplay goes on with", lang),
                        f"**{song.title}** — `{song.author}`",
                    )),
                    silent=True,
                )
            except Exception as exc:
                logger.error("Failed to send autoplay announcement: %s", exc)
        await self._record_compliance(
            player,
            "autoplay_continue",
            {
                "title": getattr(song, "title", "Unknown"),
                "author": getattr(song, "author", "Unknown"),
                "identifier": getattr(song, "identifier", None),
            },
        )
