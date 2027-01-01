"""Keeps the licence up to date while the bot runs, and says which servers it may play on."""

import asyncio
import logging
import os
from pathlib import Path
from typing import Any, Mapping, Optional

from src.configs.settings import DISCORD_TOKEN, VERSION
from src.licensing.checking import Checker, create_client
from src.licensing.decision import Standing
from src.licensing.identity import application_id

logger = logging.getLogger("VectoBeat.Licence")
FOLDER = Path(__file__).resolve().parents[2] / "data"
EVERY_SECONDS = 3600
# Without a licence it asks more often, so that a new one counts soon.
WAITING_SECONDS = 300
LOCAL_SERVERS = 1
LOCAL = "Local mode (%s): the bot plays on one server. Public operation needs a licence, see docs/licence.md."
WORRIES = {
    "not_checked": "The licence server cannot be reached. VectoBeat keeps running without limits and tries again.",
    "never_checked": "The licence server cannot be reached and no licence is stored yet. It tries again every few minutes.",
    "locked": "The licence was refused.",
}


class Licensing:
    def __init__(self, bot: Any, env: Optional[Mapping[str, str]] = None, token: str = DISCORD_TOKEN, folder: Path = FOLDER) -> None:
        self.bot = bot
        self.standing = Standing(False, "not_checked_yet")
        env = os.environ if env is None else env
        application = application_id(token)
        client = create_client(env, application, VERSION, folder) if application else None
        self.checker = Checker(client, env.get("VECTOBEAT_LICENSE_KEY", "")) if client else None
        self._task: Optional[asyncio.Task[None]] = None

    async def start(self) -> None:
        """The first check ends before the bot takes its first command."""
        await self.look()
        self._task = asyncio.create_task(self._run())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            await asyncio.gather(self._task, return_exceptions=True)
            self._task = None

    async def look(self) -> None:
        if self.checker is None:
            return
        try:
            now = await asyncio.to_thread(self.checker.check)
        except Exception:  # a mistake of ours must not end a licensed bot
            logger.exception("Checking the licence failed")
            return
        if now != self.standing:
            self._tell(now)
        self.standing = now

    def _tell(self, now: Standing) -> None:
        if now.public:
            logger.info("VectoBeat has a valid licence.")
        else:
            logger.warning(LOCAL, now.reason)
        if now.worry:
            logger.warning(WORRIES[now.worry])

    async def _run(self) -> None:
        while True:
            await asyncio.sleep(EVERY_SECONDS if self.standing.public else WAITING_SECONDS)
            await self.look()

    def may_serve(self, guild_id: Optional[int]) -> bool:
        """In local mode only the server that the bot joined first. Messages to the bot itself always."""
        if self.standing.public or guild_id is None:
            return True
        guilds = sorted(self.bot.guilds, key=lambda guild: (guild.me.joined_at.timestamp() if guild.me and guild.me.joined_at else 0, guild.id))
        return guild_id in [guild.id for guild in guilds[:LOCAL_SERVERS]] or not guilds
