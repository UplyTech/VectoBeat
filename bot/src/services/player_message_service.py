"""The player as a message in Discord: where it is, when it is sent and when it is updated.

There is one message per server that belongs to the running song. It is edited about every
15 seconds while the song moves on, and soon after something has changed. If nothing on it is
different, nothing is sent. Its place is kept in Redis (``player:message:<server>``), so that the
old one can be removed after a restart.
"""

from __future__ import annotations

import asyncio
import json
import logging
from dataclasses import dataclass
from typing import Any, Dict, Optional

import discord

from src.services import seats
from src.services.bot_options import option
from src.services.song_filter import credit
from src.utils import cards
from src.utils.embeds import EmbedFactory
from src.utils.i18n import guild_language, t
from src.utils.time import ms_to_clock
from src.views.player_view import Card, IdleView, PlayerControls, PlayerView, card_embed

logger = logging.getLogger("VectoBeat.PlayerMessage")

UPDATE_SECONDS = 15.0
# Discord allows about five changes in five seconds per channel.
GAP_SECONDS = 2.0
NEXT_SONGS = 3
BAR_LENGTH = 16
QUIET = discord.AllowedMentions.none()


def progress(position: int, duration: int, is_stream: bool, lang: str) -> str:
    """Return the times with a bar in between."""
    if is_stream or duration <= 0:
        return f"🔴 {t('Live', lang)}"
    place = min(BAR_LENGTH - 1, max(0, position) * BAR_LENGTH // duration)
    bar = "▬" * place + "🔘" + "▬" * (BAR_LENGTH - 1 - place)
    return f"`{ms_to_clock(min(position, duration))}` {bar} `{ms_to_clock(duration)}`"


@dataclass
class Shown:
    channel_id: int
    message_id: int
    layout: bool = True
    card: Any = None
    idle: bool = False


class PlayerMessages:
    def __init__(self, bot: Any) -> None:
        self.bot = bot
        self._shown: Dict[int, Shown] = {}
        self._tasks: Dict[int, asyncio.Task[None]] = {}
        self._wake: Dict[int, asyncio.Event] = {}
        self._locks: Dict[int, asyncio.Lock] = {}

    def _lock(self, guild_id: int) -> asyncio.Lock:
        return self._locks.setdefault(guild_id, asyncio.Lock())

    # ------------------------------------------------------------------ where
    def music_channel(self, guild: Any) -> Any:
        """Return the music channel of the server if there is one and the bot may write in it."""
        channel_id = str(self.bot.profile_manager.get(guild.id).music_channel_id or "")
        channel = guild.get_channel(int(channel_id)) if channel_id.isdigit() else None
        return channel if channel and self._may_write(guild, channel) else None

    def is_music_channel(self, guild: Any, channel: Any) -> bool:
        return str(channel.id) == str(self.bot.profile_manager.get(guild.id).music_channel_id or "")

    @staticmethod
    def _may_write(guild: Any, channel: Any) -> bool:
        try:
            rights = channel.permissions_for(guild.me)
        except (AttributeError, discord.ClientException):  # the channel of a thread may be unknown
            return True
        writes = rights.send_messages_in_threads if isinstance(channel, discord.Thread) else rights.send_messages
        return bool(rights.view_channel and writes and rights.embed_links)

    def channel_for(self, player: Any) -> Any:
        """Return the music channel, or the channel of the last command."""
        guild = self.bot.get_guild(player.guild_id)
        if guild is None:
            return None
        if channel := self.music_channel(guild):
            return channel
        channel_id = getattr(player, "text_channel_id", None)
        find = getattr(guild, "get_channel_or_thread", guild.get_channel)
        channel = find(int(channel_id)) if channel_id else None
        return channel if channel and self._may_write(guild, channel) else None

    def _message(self, guild: Any, shown: Shown) -> Any:
        find = getattr(guild, "get_channel_or_thread", guild.get_channel)
        channel = find(shown.channel_id)
        return channel.get_partial_message(shown.message_id) if channel else None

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

    @staticmethod
    def _key(guild_id: int) -> str:
        return f"player:message:{seats.place(guild_id)}"

    async def _known(self, guild_id: int) -> Optional[Shown]:
        """Return the last message, also the one from before a restart."""
        if guild_id in self._shown:
            return self._shown[guild_id]
        try:
            stored = await self.bot.playlist_service._redis.get(self._key(guild_id))
        except Exception:
            return None
        if not stored:
            return None
        place = json.loads(stored)
        return Shown(int(place["channel"]), int(place["message"]))

    async def owns(self, guild_id: int, message_id: int) -> bool:
        shown = await self._known(guild_id)
        return shown is not None and shown.message_id == message_id

    async def _forget(self, guild_id: int) -> None:
        self._shown.pop(guild_id, None)
        try:
            await self.bot.playlist_service._redis.delete(self._key(guild_id))
        except Exception as exc:
            logger.debug("Place of the player message not removed: %r", exc)

    async def _remove(self, guild: Any, shown: Optional[Shown]) -> None:
        if shown is None:
            return
        await self._forget(guild.id)
        message = self._message(guild, shown)
        if message:
            try:
                await message.delete()
            except discord.HTTPException as exc:
                logger.debug("Old player message not deleted: %s", exc)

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

    # ------------------------------------------------------------------ what happened
    async def song_started(self, player: Any) -> None:
        guild = self.bot.get_guild(player.guild_id)
        channel = self.channel_for(player)
        if guild is None or channel is None or player.current is None:
            return
        async with self._lock(guild.id):
            in_music_channel = self.is_music_channel(guild, channel)
            mode = "one" if in_music_channel else await option(self.bot, guild.id, "playerMessage")
            minimal = self.bot.profile_manager.get(guild.id).announcement_style == "minimal"
            shown = await self._known(guild.id)
            if mode == "on_request" and guild.id not in self._shown:
                return
            if mode != "on_request" and minimal and not in_music_channel:
                return  # music_events.py writes one line per song
            card = await self._card(player, guild)
            if shown and mode == "per_song":
                if shown.card:
                    await self._edit(guild, shown, shown.card, over=True)
                shown = None
            on_top = shown and shown.channel_id == channel.id and (shown.card or shown.idle) and (
                mode == "on_request" or channel.last_message_id == shown.message_id)
            if not (shown and on_top and await self._edit(guild, shown, card)):
                await self._remove(guild, shown)
                await self._send(guild, channel, card)
        self._start(guild.id)

    async def show(self, player: Any, channel: Any, inter: Any = None) -> bool:
        """Put the player at the bottom of ``channel`` because somebody asked for it."""
        guild = self.bot.get_guild(player.guild_id)
        async with self._lock(guild.id):
            await self._remove(guild, await self._known(guild.id))
            sent = await self._send(guild, channel, await self._card(player, guild), inter)
        self._start(guild.id)
        return sent is not None

    async def to_bottom(self, guild_id: int) -> None:
        """Send the message again if somebody has written below it."""
        guild = self.bot.get_guild(guild_id)
        player = self.bot.lavalink.player_manager.get(guild_id)
        shown = await self._known(guild_id)
        channel = guild.get_channel(shown.channel_id) if guild and shown else None
        if shown is None or channel is None or channel.last_message_id == shown.message_id:
            return
        if player and player.current and not player.fetch("quiz"):
            await self.show(player, channel)
        elif self.is_music_channel(guild, channel):
            await self.invite(guild, channel)

    async def idle(self, guild_id: int) -> None:
        """Nothing is playing any more."""
        guild = self.bot.get_guild(guild_id)
        if guild is None:
            return
        self._halt(guild.id)
        # One invitation in the music channel is enough, and it comes from VectoBeat itself.
        channel = self.music_channel(guild)
        if channel and seats.current() is None:
            await self.invite(guild, channel)
            return
        async with self._lock(guild.id):
            shown = await self._known(guild.id)
            if shown and shown.card and await option(self.bot, guild.id, "playerMessage") == "per_song":
                await self._edit(guild, shown, shown.card, over=True)
                await self._forget(guild.id)
            else:
                await self._remove(guild, shown)

    async def invite(self, guild: Any, channel: Any) -> bool:
        """Show in the music channel that it waits for the name of a song."""
        async with self._lock(guild.id):
            shown = await self._known(guild.id)
            if shown and shown.idle and shown.message_id == channel.last_message_id:
                return True
            await self._remove(guild, shown)
            view = IdleView(guild_language(self.bot, guild))
            try:
                message = await channel.send(view=view, silent=True)
            except discord.HTTPException as exc:
                logger.warning("Music channel of guild %s cannot be used: %s", guild.id, exc)
                return False
            await self._note(guild.id, Shown(channel.id, message.id, idle=True))
            return True

    async def leave_channel(self, guild: Any) -> None:
        """Remove the message, because the music channel was switched off."""
        self._halt(guild.id)
        async with self._lock(guild.id):
            await self._remove(guild, await self._known(guild.id))

    # ------------------------------------------------------------------ keeping it up to date
    async def refresh(self, guild_id: int) -> bool:
        """Update the message if something is different. Returns False if there is nothing to update any more."""
        async with self._lock(guild_id):
            guild = self.bot.get_guild(guild_id)
            player = self.bot.lavalink.player_manager.get(guild_id)
            shown = self._shown.get(guild_id)
            if not (guild and player and player.current and shown and shown.card) or player.fetch("quiz"):
                return False
            card = await self._card(player, guild)
            return card == shown.card or await self._edit(guild, shown, card)

    def wake(self, guild_id: int) -> None:
        if event := self._wake.get(guild_id):
            event.set()

    def _start(self, guild_id: int) -> None:
        if guild_id not in self._shown:
            return
        task = self._tasks.get(guild_id)
        if task is None or task.done():
            self._wake[guild_id] = asyncio.Event()
            self._tasks[guild_id] = asyncio.create_task(self._run(guild_id, self._wake[guild_id]))

    async def _run(self, guild_id: int, event: asyncio.Event) -> None:
        while True:
            try:
                await asyncio.wait_for(event.wait(), UPDATE_SECONDS)
            except asyncio.TimeoutError:
                pass
            event.clear()
            try:
                if not await self.refresh(guild_id):
                    return
            except Exception:
                logger.exception("Player message of guild %s not updated", guild_id)
            await asyncio.sleep(GAP_SECONDS)

    def _halt(self, guild_id: int) -> None:
        self._wake.pop(guild_id, None)
        if task := self._tasks.pop(guild_id, None):
            task.cancel()

    def close(self) -> None:
        for guild_id in list(self._tasks):
            self._halt(guild_id)
