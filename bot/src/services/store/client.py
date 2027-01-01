"""Redis with the prefix of the bot in front of every key."""

from __future__ import annotations

import ssl
from fnmatch import fnmatchcase
from typing import Any, AsyncIterator, List, Optional, Tuple
from typing import TYPE_CHECKING

import redis.asyncio as redis
from redis import ResponseError
from redis.asyncio.client import Pipeline

from src.configs.sections.storage import RedisConfig
from src.services.store.common import logger
from src.services.store.names import MOVED, OLD_KEYS, PREFIX, keys_of, with_prefix

if TYPE_CHECKING:
    from src.services.storage import Records


class _Pipe(Pipeline):
    """A transaction with the same rules."""

    records: Optional["Records"] = None

    def pipeline_execute_command(self, *args: Any, **options: Any) -> Any:
        self._note(args)
        return super().pipeline_execute_command(*with_prefix(args), **options)

    async def immediate_execute_command(self, *args: Any, **options: Any) -> Any:
        if self.records:
            await self.records.present(keys_of(args))
        return await super().immediate_execute_command(*with_prefix(args), **options)

    def _note(self, args: Tuple[Any, ...]) -> None:
        self.__dict__.setdefault("_queued", []).append(args)

    async def execute(self, raise_on_error: bool = True) -> List[Any]:
        queued: List[Tuple[Any, ...]] = self.__dict__.pop("_queued", [])
        if self.records and not self.watching:
            await self.records.present(tuple({key for args in queued for key in keys_of(args)}))
        result = await super().execute(raise_on_error)
        if self.records:
            for args in queued:
                self.records.done(args)
        return result


class Storage(redis.Redis):
    """Redis with the prefix and the second copy."""

    records: Optional["Records"] = None

    async def execute_command(self, *args: Any, **options: Any) -> Any:
        keys = keys_of(args)
        if self.records:
            await self.records.present(keys)
        result = await super().execute_command(*with_prefix(args), **options)
        if self.records:
            self.records.done(args)
        return result

    def pipeline(self, transaction: bool = True, shard_hint: Optional[str] = None) -> _Pipe:
        pipe = _Pipe(self.connection_pool, self.response_callbacks, transaction, shard_hint)
        pipe.records = self.records
        return pipe

    async def scan_iter(self, match: Any = None, count: Optional[int] = None, _type: Optional[str] = None, **options: Any) -> AsyncIterator[str]:
        pattern = str(match or "*")
        if self.records:
            await self.records.present(tuple(key for key in self.records.known if fnmatchcase(key, pattern)))
        cursor: Any = "0"
        while cursor != 0:
            cursor, found = await super().execute_command("SCAN", cursor, "MATCH", f"{PREFIX}{pattern}", *(("COUNT", count) if count else ()))
            for key in found:
                yield str(key).removeprefix(PREFIX)

    # ------------------------------------------------------------------ from before the prefix
    async def move_old_keys(self) -> int:
        """Rename keys from before the prefix once. Their end stays. A key that exists under the new name wins."""
        if await self.exists(MOVED):
            return 0
        moved = 0
        for pattern in OLD_KEYS:
            cursor: Any = "0"
            while cursor != 0:
                cursor, found = await super().execute_command("SCAN", cursor, "MATCH", pattern, "COUNT", 500)
                for key in found:
                    moved += int(bool(await super().execute_command("RENAMENX", key, f"{PREFIX}{key}")))
        await self.set(MOVED, "1")
        return moved

    async def prepare(self) -> None:
        try:
            if moved := await self.move_old_keys():
                logger.info("Moved %s keys under %s.", moved, PREFIX)
        except ResponseError as exc:
            # A user limited to vectobeat:* cannot see older keys. Then there are none of ours either.
            logger.info("Keys from before the prefix were not looked for: %s", str(exc).split(" ")[0])


def connect(config: RedisConfig) -> Storage:
    """The connection of the bot. ``REDIS_USERNAME`` is for a Redis whose user ``default`` is switched off."""
    secure = {"ssl": True, "ssl_ca_certs": config.ca_path, "ssl_cert_reqs": ssl.CERT_REQUIRED} if config.ca_path else {}
    return Storage(host=config.host, port=config.port, username=config.username or None, password=config.password or None, db=config.db, decode_responses=True, **secure)
