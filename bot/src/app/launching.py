"""Asks Discord how many servers there are, and starts the bot with the right number of shards."""

import asyncio
import logging
import math
import signal
from typing import Callable, List

from discord.http import HTTPClient, Route

from src.app.intents import INTENTS, may_read_messages, may_see_games


async def launch(create: Callable, token: str) -> None:
    http = HTTPClient(loop=asyncio.get_running_loop())

    logging.getLogger("discord").info("Querying global guild count to calculate exactly 5 shards/guild...")
    try:
        await http.static_login(token)
        # We fetch the first 1 response to get the exact count, or loop through if >200
        # Discord returns a list of user guilds. For a bot, /users/@me/guilds
        guilds = []
        after = None
        while True:
            params = {"limit": 200}
            if after:
                params["after"] = after
            resp = await http.request(Route("GET", "/users/@me/guilds"), params=params)
            guilds.extend(resp)
            if len(resp) < 200:
                break
            after = resp[-1]["id"]

        guild_count = len(guilds)
        shard_count = math.ceil(guild_count / 5.0) if guild_count > 0 else 1
        logging.getLogger("discord").info("Bot is in %d guilds. Enforcing exactly %d shards.", guild_count, shard_count)
    except Exception as exc:
        logging.getLogger("discord").error("Failed to query guild count from Discord API. Defaulting to 1 shard. %s", exc)
        shard_count = 1

    try:
        INTENTS.message_content = INTENTS.message_content and await may_read_messages(http)
        INTENTS.presences = INTENTS.presences and await may_see_games(http)
    finally:
        await http.close()

    # Run the bot with the precise 5-guild shard count.
    bot_instance = create(override_shard_count=shard_count)
    # Docker stops the bot with this signal. Without an answer to it nothing would be saved.
    stopping: List[asyncio.Task[None]] = []
    try:
        asyncio.get_running_loop().add_signal_handler(
            signal.SIGTERM, lambda: stopping or stopping.append(asyncio.create_task(bot_instance.close())))
    except NotImplementedError:  # Windows
        pass
    await bot_instance.start(token)
    if stopping:
        await stopping[0]
