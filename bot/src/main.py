"""Application bootstrap for the VectoBeat Discord bot.

This module wires together configuration, logging, Lavalink connectivity and
dynamic extension loading so the bot can be launched with a single call to
``python -m src.main``.  The module intentionally keeps side effects in the
``setup_hook`` lifecycle to make the import safe for testing.
"""

import asyncio
import logging
from typing import Any, Awaitable, Callable, List, Optional, Union, cast

import discord
from discord.ext import commands

from src.app.closing import Closing
from src.app.command_sync import CommandSync
from src.app.intents import INTENTS, MEMBER_CACHE_FLAGS, SeatedTree
from src.app.panel_check import PanelCheck
from src.app.launching import launch
from src.app.services import create_services
from src.app.starting import Starting
from src.configs.settings import CONFIG, DISCORD_TOKEN
from src.services import seats
from src.services.comeback_service import Comeback
from src.services.health_service import HealthState
from src.services.lavalink.client import MusicClient
from src.services.lavalink_service import LavalinkManager
from src.services.session_service import SessionService
from src.services.trouble_service import Troubles


class VectoBeat(CommandSync, PanelCheck, Closing, Starting, commands.AutoShardedBot):
    """Main bot implementation.

    ``AutoShardedBot`` is used so that the bot can scale automatically when the
    guild count grows.  The class adds a Lavalink manager, structured cleanup
    hooks and eager cog loading.
    """

    # These belong to the bot that plays: VectoBeat itself or a further one.
    lavalink: MusicClient = cast(Any, seats.Seated())
    lavalink_manager: LavalinkManager = cast(Any, seats.Seated())
    session: SessionService = cast(Any, seats.Seated())
    troubles: Troubles = cast(Any, seats.Seated())
    comeback: Comeback = cast(Any, seats.Seated())

    def __init__(self, override_shard_count: Optional[int] = None):
        super().__init__(
            command_prefix=commands.when_mentioned,
            intents=INTENTS,
            help_command=None,
            shard_count=override_shard_count or CONFIG.bot.shard_count,
            shard_ids=CONFIG.bot.shard_ids,  # type: ignore[arg-type]
            chunk_guilds_at_startup=False,
            member_cache_flags=MEMBER_CACHE_FLAGS,
            # Titles and names come from strangers. In Components V2 an "@everyone" in them would ring everywhere.
            allowed_mentions=discord.AllowedMentions.none(),
            max_messages=None,  # What people write is not kept, not even in memory.
            enable_raw_presences=INTENTS.presences,
            tree_cls=SeatedTree,
        )
        self.logger: Optional[logging.Logger] = None
        self._cleanup_tasks: List[Union[Callable[[], Awaitable[None]], Awaitable[None]]] = []

        create_services(self)
        self._entrypoint_payloads: List[dict] = []
        # What Discord got last, see texts_changed().
        self._commands_sent: Optional[str] = None
        self._panel_parity_task: Optional[asyncio.Task] = None
        # Persist uptime on shutdown
        self.add_cleanup_task(HealthState.persist_async)

    async def on_message(self, _message: discord.Message) -> None:
        """Leave out the text commands of discord.py. ``events/prefix_events.py`` reads chat messages."""


if __name__ == "__main__":
    asyncio.run(launch(VectoBeat, DISCORD_TOKEN))
