"""Sends, edits and removes the message."""

from __future__ import annotations

import json
from typing import Any, Optional

import discord

from src.services.bot_options import option
from src.services.player_message.common import NEXT_SONGS, QUIET, logger
from src.services.player_message.remembering import Remembering
from src.services.player_message.shown import Shown, progress
from src.services.song_filter import credit
from src.utils import cards
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.time import ms_to_clock
from src.views.player_card import Card, card_embed
from src.views.player_view import PlayerControls, PlayerView


class Sending(Remembering):
    """Sends, edits and removes the message."""

    # ------------------------------------------------------------------ what is on it
    async def _card(self, player: Any, guild: Any) -> Card:
        track = player.current
        lang = guild_language(self.bot, guild)
        requester = getattr(track, "requester", None)
        name = avatar = None
        if requester and requester == self.bot.user.id:
            name = t("Autoplay", lang)
        elif requester:
            person = (await self.bot.panel._look_up(guild, [int(requester)])).get(int(requester)) or {}
            name, avatar = person.get("name"), person.get("avatar")
        queue = list(player.queue)
        streaming = await option(self.bot, guild.id, "streamerMode")
        factory = EmbedFactory(guild.id, lang)
        try:
            accent = int(str(self.bot.server_settings.branding_snapshot(guild.id)["accent"]).lstrip("#"), 16)
        except (AttributeError, KeyError, ValueError):
            accent = factory.theme.color_primary
        return Card(
            title=str(track.title),
            author=str(track.author or ""),
            uri=getattr(track, "uri", None),
            cover=getattr(track, "artwork_url", None),
            progress=progress(int(player.position or 0), int(track.duration or 0), bool(getattr(track, "is_stream", False)), lang),
            paused=bool(player.paused),
            volume=int(player.volume),
            upcoming=tuple(f"{entry.title} — {ms_to_clock(entry.duration or 0)}" for entry in queue[:NEXT_SONGS]),
            more=max(0, len(queue) - NEXT_SONGS),
            requester=name,
            avatar=avatar,
            credit=credit(track) if streaming else None,
            accent=accent & 0xFFFFFF,
            lang=lang,
        )

    # ------------------------------------------------------------------ sending and changing
    async def _send(self, guild: Any, channel: Any, card: Card, inter: Any = None) -> Optional[Shown]:
        """Send the message, as an embed if Discord does not take the new form. With ``inter`` it answers a command."""
        async def send(**parts: Any) -> Any:
            if inter is None:
                return await channel.send(silent=True, allowed_mentions=QUIET, **parts)
            await inter.response.send_message(allowed_mentions=QUIET, **parts)
            return await inter.original_response()

        for layout in (True, False):
            try:
                if layout:
                    message = await send(view=PlayerView(self.bot, card))
                else:
                    controls = PlayerControls(self.bot, card.lang)
                    controls.stop()  # the persistent view answers, see player_events.py
                    message = await send(view=cards.card(card_embed(guild.id, card), controls))
            except (discord.HTTPException, TypeError, ValueError) as exc:
                logger.warning("Player message (%s) not sent in guild %s: %s", "layout" if layout else "embed", guild.id, exc)
                continue
            return await self._note(guild.id, Shown(channel.id, message.id, layout, card))
        return None

    async def _note(self, guild_id: int, shown: Shown) -> Shown:
        self._shown[guild_id] = shown
        place = json.dumps({"channel": shown.channel_id, "message": shown.message_id})
        try:
            await self.bot.playlist_service._redis.set(self._key(guild_id), place)
        except Exception as exc:
            logger.debug("Place of the player message not stored: %r", exc)
        return shown

    async def _edit(self, guild: Any, shown: Shown, card: Card, *, over: bool = False) -> bool:
        """Change the message. Returns False if it is gone."""
        message = self._message(guild, shown)
        if message is None:
            await self._forget(guild.id)
            return False
        try:
            if shown.layout:
                await message.edit(view=PlayerView(self.bot, card, over=over), allowed_mentions=QUIET)
            else:
                controls = PlayerControls(self.bot, card.lang)
                controls.stop()
                await message.edit(view=cards.card(card_embed(guild.id, card), None if over else controls))
        except (discord.NotFound, discord.Forbidden):
            await self._forget(guild.id)
            return False
        except discord.HTTPException as exc:
            logger.debug("Player message not changed: %s", exc)
            if shown.layout and exc.status == 400 and not over:
                channel = message.channel if hasattr(message, "channel") else guild.get_channel(shown.channel_id)
                await self._remove(guild, shown)
                return await self._send(guild, channel, card) is not None
            return True
        shown.card, shown.idle = card, False
        return True
