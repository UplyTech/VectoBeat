"""VectoBeat 2, 3 and so on: further bots for further voice channels of the same server.

Each has an account and a token of its own (``EXTRA_BOT_TOKENS``) and runs in the same process. They have no
commands and write nothing. VectoBeat takes the commands, picks a free one and sends the messages.
Without tokens nothing of this exists. See docs/extra_bots.md for what has to be set up at Discord.
"""

from __future__ import annotations

import asyncio
import logging
import time
from typing import Any, Dict, List, Optional, Sequence, Tuple

import discord

from src.services import seats
from src.services.comeback_service import Comeback
from src.services.lavalink_service import LavalinkManager
from src.services.session_service import SessionService
from src.services.trouble_service import Troubles
from src.utils.tracks import visible_song

logger = logging.getLogger("VectoBeat.ExtraBots")

LIMIT = 9
RESERVED_SECONDS = 10.0
READY_SECONDS = 120
RIGHTS = discord.Permissions(view_channel=True, connect=True, speak=True, use_voice_activation=True)


class ExtraBot(discord.AutoShardedClient):
    """A bot that only plays. Everything it needs to know it reads from VectoBeat."""

    def __init__(self, main: Any, number: int) -> None:
        super().__init__(
            intents=discord.Intents(guilds=True, voice_states=True),
            member_cache_flags=discord.MemberCacheFlags.none(),
            chunk_guilds_at_startup=False,
            allowed_mentions=discord.AllowedMentions.none(),
            max_messages=None,
            activity=discord.Activity(type=discord.ActivityType.listening, name="/play"),
        )
        self.main = main
        self.number = number
        self.lavalink: Any = None
        self.lavalink_manager: Any = None
        self.session = SessionService(main)
        self.troubles = Troubles(main)
        self.comeback = Comeback(main)
        self._running: Optional[asyncio.Task[None]] = None

    @property
    def title(self) -> str:
        return self.user.display_name if self.user else f"VectoBeat {self.number}"

    @property
    def invite(self) -> str:
        return discord.utils.oauth_url(self.application_id or 0, permissions=RIGHTS, scopes=("bot",))

    async def begin(self, token: str, nodes: Sequence[Any]) -> None:
        await self.login(token)
        self.lavalink_manager = LavalinkManager(self, nodes)
        await self.lavalink_manager.connect()
        client = self.lavalink
        client.seat, client.rescue = self, self.troubles.rescue
        client.elsewhere, client.left_out = self.troubles.elsewhere, self.troubles.left_out
        # The same services listen to the players of all bots.
        client._event_hooks = self.main.lavalink._event_hooks
        self._running = asyncio.create_task(self.connect(reconnect=True))
        self._running.add_done_callback(self._ended)
        await asyncio.wait_for(self.wait_until_ready(), READY_SECONDS)
        with seats.acting(self):
            await self.comeback.start()

    def _ended(self, task: asyncio.Task[None]) -> None:
        if not task.cancelled() and (problem := task.exception()):
            logger.error("Further bot %s has stopped: %r", self.number, problem)

    def player(self, guild_id: int) -> Any:
        """Return the player if this bot is in a voice channel of the server."""
        player = self.lavalink.player_manager.get(guild_id) if self.lavalink else None
        return player if player is not None and player.is_connected else None

    def may_join(self, guild_id: int, channel_id: int) -> bool:
        guild = self.get_guild(guild_id)
        channel = guild.get_channel(channel_id) if guild else None
        if guild is None or channel is None:
            return False
        rights = channel.permissions_for(guild.me)
        return rights.view_channel and rights.connect and rights.speak

    async def finish(self) -> None:
        with seats.acting(self):
            await self.comeback.close()
            self.troubles.close()
            await self.session.close()
        if self.lavalink_manager:
            await self.lavalink_manager.close()
        await self.close()


class ExtraBots:
    """Starts the further bots and says which one plays where."""

    def __init__(self, main: Any, tokens: Sequence[str], nodes: Sequence[Any]) -> None:
        self.main = main
        self.bots: List[ExtraBot] = []
        self._tokens = list(dict.fromkeys(tokens))[:LIMIT]
        self._nodes = nodes
        self._reserved: Dict[Tuple[int, int], Tuple[float, int]] = {}
        self._task: Optional[asyncio.Task[None]] = None

    async def start(self) -> None:
        """Begin in the background, VectoBeat does not wait for it."""
        if self._tokens and self._task is None:
            self._task = asyncio.create_task(self._start_all())

    async def _start_all(self) -> None:
        for number, token in enumerate(self._tokens, 2):
            extra = ExtraBot(self.main, number)
            try:
                await extra.begin(token, self._nodes)
            except Exception as exc:  # a wrong token must not stop the others
                reason = "Discord does not accept its token" if isinstance(exc, discord.LoginFailure) else repr(exc)
                logger.error("Further bot %s did not start: %s", number, reason)
                await extra.finish()
                continue
            if extra.user and self.main.user and extra.user.id == self.main.user.id:
                logger.error("Further bot %s has the token of VectoBeat itself. It needs an account of its own.", number)
                await extra.finish()
                continue
            self.bots.append(extra)
            logger.info("Further bot %s is ready as %s on %s server(s).", number, extra.title, len(extra.guilds))

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
        for extra in self.bots:
            try:
                await extra.finish()
            except Exception as exc:
                logger.warning("Further bot %s did not end properly: %r", extra.number, exc)
        self.bots = []

    # ------------------------------------------------------------------ who plays where
    def _main_player(self, guild_id: int) -> Any:
        with seats.acting(None):
            player = self.main.lavalink.player_manager.get(guild_id)
        return player if player is not None and player.is_connected else None

    def _players(self, guild_id: int) -> List[Tuple[Optional[ExtraBot], Any]]:
        return [(None, self._main_player(guild_id)), *((extra, extra.player(guild_id)) for extra in self.bots)]

    def in_channel(self, guild_id: int, channel_id: Any) -> Tuple[bool, Optional[ExtraBot]]:
        """Return whether one of the bots is in this voice channel, and which one."""
        for seat, player in self._players(guild_id):
            if player and str(player.channel_id) == str(channel_id):
                return True, seat
        return False, None

    def _free(self, extra: ExtraBot, guild_id: int, channel_id: int) -> bool:
        until, wanted = self._reserved.get((guild_id, extra.number), (0.0, 0))
        taken = until > time.monotonic() and wanted != channel_id
        return not taken and extra.player(guild_id) is None and extra.may_join(guild_id, channel_id)

    def allowed(self, guild_id: int) -> bool:
        """Further bots come with Pro. While the plan is not known yet, nobody is sent away."""
        return self.main.server_settings.known_tier(guild_id) not in ("free", "starter")

    def pick(self, guild: Any, channel_id: Optional[int], *, starting: bool = False, reserve: bool = False) -> Optional[ExtraBot]:
        """Return the bot for somebody in this channel, None for VectoBeat itself.

        ``starting`` is for commands that begin music: if VectoBeat is busy elsewhere, a free bot takes over.
        Without a free one it is VectoBeat, as if there were no further bots.
        """
        found, seat = self.in_channel(guild.id, channel_id) if channel_id else (False, None)
        if found:
            return seat
        main = self._main_player(guild.id)
        if not starting or channel_id is None:
            return None if main else next((extra for extra in self.bots if extra.player(guild.id)), None)
        if main is None or not self.allowed(guild.id):
            return None
        extra = next((entry for entry in self.bots if self._free(entry, guild.id, channel_id)), None)
        if extra and reserve:  # two people in two channels may ask at the same moment
            self._reserved[(guild.id, extra.number)] = (time.monotonic() + RESERVED_SECONDS, channel_id)
        return extra

    async def owner_of(self, guild_id: int, message_id: int) -> Optional[ExtraBot]:
        for extra in self.bots:
            with seats.acting(extra):
                if await extra.session.messages.owns(guild_id, message_id):
                    return extra
        return None

    def by_number(self, number: Any) -> Optional[ExtraBot]:
        return next((extra for extra in self.bots if str(extra.number) == str(number)), None)

    # ------------------------------------------------------------------ what the Control Panel shows
    def board(self, guild: Any) -> List[Dict[str, Any]]:
        """Return every bot with the channel it is in and what it plays."""
        rows = []
        for seat, player in self._players(guild.id):
            song = visible_song(player) if player else None
            account = seat or self.main
            rows.append({
                "number": seat.number if seat else 1,
                "name": account.user.display_name if account.user else "VectoBeat",
                "onServer": seat is None or seat.get_guild(guild.id) is not None,
                "invite": f"{seat.invite}&guild_id={guild.id}" if seat else None,
                "channelId": str(player.channel_id) if player else None,
                "song": getattr(song, "title", None),
                "paused": bool(player.paused) if player else False,
                "locked": seat is not None and player is None and not self.allowed(guild.id),
            })
        return rows
