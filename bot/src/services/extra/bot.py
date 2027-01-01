"""One further bot in the same program."""

from __future__ import annotations

import asyncio
from typing import Any, Optional, Sequence

import discord

from src.services import seats
from src.services.comeback_service import Comeback
from src.services.extra.common import READY_SECONDS, logger
from src.services.lavalink_service import LavalinkManager
from src.services.session_service import SessionService
from src.services.trouble_service import Troubles

LIMIT = 9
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
