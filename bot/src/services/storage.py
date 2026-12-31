"""One way to Redis for the whole bot.

* Every key lies under ``vectobeat:``, so that several programs can share a Redis and a user of its own
  can be limited to that. The rest of the bot keeps writing the short names.
* What must not get lost (playlists, schedule, rules and options of a server) is also kept in the
  database of the website. A shared Redis may throw keys away when it runs out of memory. Then the key is
  fetched again before it is used, and never answered with "is not there".

Personal data (favorites, own greeting, statistics) stays in Redis only.
"""

from __future__ import annotations

import asyncio
import hashlib
import json
import logging
import ssl
from fnmatch import fnmatchcase
from typing import Any, AsyncIterator, Dict, List, Optional, Set, Tuple

import aiohttp
import redis.asyncio as redis
from redis import RedisError, ResponseError
from redis.asyncio.client import Pipeline

from src.configs.schema import ControlPanelAPIConfig, RedisConfig

logger = logging.getLogger("VectoBeat.Storage")

PREFIX = "vectobeat:"
MOVED = "storage:moved"
# Names from before the prefix. Only these are moved, the Redis may belong to others too.
OLD_KEYS = (
    "playlist:*", "playlist-share:*", "panel:*", "favorites:*", "autoplay:*", "player:message:*", "player:now:*", "player:queue:*", "owner-note:*",
)
KEPT = ("playlist:", "panel:schedule:", "panel:rules:", "panel:options:", "panel:look:")

_FIRST = frozenset(
    "GET SET SETEX SETNX GETDEL STRLEN INCR INCRBY EXPIRE PEXPIRE PERSIST TTL TYPE HGET HSET HMGET HDEL HVALS HGETALL HKEYS HLEN HEXISTS HSETNX HINCRBY "
    "LPUSH RPUSH LPOP RPOP LTRIM LRANGE LSET LLEN LREM ZADD ZCARD ZRANGE ZREVRANGE ZREM ZSCORE ZREMRANGEBYRANK SADD SREM SMEMBERS SISMEMBER SCARD".split())
_ALL = frozenset("DEL UNLINK EXISTS WATCH MGET TOUCH".split())
_NONE = frozenset("PING UNWATCH MULTI EXEC DISCARD INFO".split())
_WRITES = frozenset("SET SETEX SETNX GETDEL HSET HDEL HSETNX HINCRBY DEL UNLINK".split())
# After these a key may be gone on purpose.
_REMOVES = frozenset("GETDEL HDEL DEL UNLINK".split())


def with_prefix(args: Tuple[Any, ...]) -> Tuple[Any, ...]:
    """Put the prefix before every key. A command nobody has looked at is refused instead of touching foreign keys."""
    command = str(args[0]).upper()
    if command in _FIRST:
        return (args[0], f"{PREFIX}{args[1]}", *args[2:])
    if command in _ALL:
        return (args[0], *(f"{PREFIX}{key}" for key in args[1:]))
    if command in _NONE:
        return args
    raise RedisError(f"{command} is not known to services/storage.py")


def keys_of(args: Tuple[Any, ...]) -> Tuple[str, ...]:
    command = str(args[0]).upper()
    if command in _FIRST:
        return (str(args[1]),)
    return tuple(str(key) for key in args[1:]) if command in _ALL else ()


def is_kept(key: str) -> bool:
    return key.startswith(KEPT)


def digest(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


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


# ------------------------------------------------------------------ the second copy
SEND_SECONDS = 2.0
RETRY_SECONDS = 30.0
AT_ONCE = 20
LARGEST_BATCH = 3_000_000
PATH = "/api/bot/records"


class Records:
    """Keeps the copy in the database of the website up to date, and brings a lost key back."""

    def __init__(self, storage: Storage, api: ControlPanelAPIConfig) -> None:
        self.storage, self.api = storage, api
        # Keys that the website has. Only these can be missing in Redis by mistake.
        self.known: Set[str] = set()
        self._dirty: Set[str] = set()
        # Those of them that were deleted on purpose.
        self._deleted: Set[str] = set()
        self._ready = False
        self._session: Optional[aiohttp.ClientSession] = None
        self._task: Optional[asyncio.Task[None]] = None
        self._restoring = asyncio.Lock()
        self._wake = asyncio.Event()

    @property
    def enabled(self) -> bool:
        return bool(self.api.enabled and self.api.base_url and (self.api.api_key or "").strip())

    # ------------------------------------------------------------------ lifecycle
    async def start(self) -> None:
        if not self.enabled or self._task:
            return
        self._session = aiohttp.ClientSession(timeout=aiohttp.ClientTimeout(total=20), headers={"Authorization": f"Bearer {self.api.api_key}"})
        self.storage.records = self
        try:
            await self.compare()
        except (aiohttp.ClientError, asyncio.TimeoutError, RedisError, ValueError) as exc:
            logger.warning("The copy of playlists and settings cannot be reached yet: %s", type(exc).__name__)
        self._task = asyncio.create_task(self._loop())

    async def close(self) -> None:
        if self._task:
            self._task.cancel()
            self._task = None
            try:
                await asyncio.wait_for(self.send(), 10)
            except Exception as exc:
                logger.warning("The last changes were not copied, the next start does it: %s", type(exc).__name__)
        if self._session:
            await self._session.close()
            self._session = None
        self.storage.records = None

    async def _loop(self) -> None:
        while True:
            await self._wake.wait()
            await asyncio.sleep(SEND_SECONDS)
            self._wake.clear()
            try:
                if not self._ready:
                    await self.compare()
                await self.send()
            except (aiohttp.ClientError, asyncio.TimeoutError, RedisError, ValueError) as exc:
                logger.warning("Playlists and settings not copied, trying again: %s", type(exc).__name__)
                await asyncio.sleep(RETRY_SECONDS)
                self._wake.set()

    # ------------------------------------------------------------------ called by the storage
    def done(self, args: Tuple[Any, ...]) -> None:
        """Remember what a command has changed."""
        command = str(args[0]).upper()
        keys = {key for key in keys_of(args) if is_kept(key)} if command in _WRITES else set()
        if not keys:
            return
        self._dirty |= keys
        self._deleted = self._deleted | keys if command in _REMOVES else self._deleted - keys
        self._wake.set()

    async def present(self, keys: Tuple[str, ...]) -> None:
        """Bring back what the website has and Redis has lost. If that fails, the command fails too, instead of writing over it."""
        wanted = [key for key in keys if key in self.known and key not in self._dirty]
        if not wanted:
            return
        lost = [key for key in wanted if not await redis.Redis.execute_command(self.storage, "EXISTS", f"{PREFIX}{key}")]
        if not lost:
            return
        async with self._restoring:
            try:
                await self._restore(lost)
            except (aiohttp.ClientError, asyncio.TimeoutError, ValueError) as exc:
                raise RedisError(f"A lost key could not be fetched again: {type(exc).__name__}") from exc
        logger.warning("Redis has lost %s keys, they are back from the database. Its memory may be too small.", len(lost))

    # ------------------------------------------------------------------ website
    async def _ask(self, method: str, body: Optional[Dict[str, Any]] = None, **query: str) -> Dict[str, Any]:
        assert self._session is not None
        async with self._session.request(method, f"{self.api.base_url.rstrip('/')}{PATH}", params=query, json=body, allow_redirects=False) as answer:
            if answer.status != 200:
                raise ValueError(f"status {answer.status}")
            content = await answer.json()
            if not isinstance(content, dict):
                raise ValueError("unexpected answer")
            return content

    async def _restore(self, keys: List[str]) -> None:
        for start in range(0, len(keys), AT_ONCE):
            part = keys[start:start + AT_ONCE]
            found = (await self._ask("POST", {"read": part})).get("records", [])
            for record in found:
                await self._write(record["key"], record["kind"], record["value"])
            # Deleted there by somebody else: then it is really gone.
            self.known -= set(part) - {record["key"] for record in found}

    async def _write(self, key: str, kind: str, value: str) -> None:
        name = f"{PREFIX}{key}"
        run = redis.Redis.execute_command
        if kind == "hash":
            for field, content in json.loads(value).items():
                await run(self.storage, "HSETNX", name, field, content)
        else:
            await run(self.storage, "SET", name, value, "NX")

    async def _read(self, key: str) -> Optional[Tuple[str, str]]:
        """Return kind and content as they are stored on the website."""
        name = f"{PREFIX}{key}"
        run = redis.Redis.execute_command
        kind = str(await run(self.storage, "TYPE", name))
        if kind == "string":
            value = await run(self.storage, "GET", name)
            return ("string", str(value)) if value is not None else None
        if kind == "hash":
            fields = await run(self.storage, "HGETALL", name)
            return ("hash", json.dumps(dict(sorted(fields.items())), ensure_ascii=False)) if fields else None
        return None

    async def compare(self) -> None:
        """Once per start: what is missing here comes back, what is newer here goes over."""
        there: Dict[str, str] = {}
        after = ""
        while True:
            page = await self._ask("GET", after=after) if after else await self._ask("GET")
            there.update({str(key): str(mark) for key, mark in page["index"]})
            after = str(page.get("next") or "")
            if not after:
                break
        here: Set[str] = set()
        for prefix in KEPT:
            cursor: Any = "0"
            while cursor != 0:
                cursor, found = await redis.Redis.execute_command(self.storage, "SCAN", cursor, "MATCH", f"{PREFIX}{prefix}*", "COUNT", 500)
                here.update(str(key).removeprefix(PREFIX) for key in found)
        lost = [key for key in there if key not in here and key not in self._dirty]
        await self._restore(lost)
        # Changed before the website could be asked: fields that Redis had lost by then come back.
        await self._restore([key for key in self._dirty if key in there and key in here and key.startswith("panel:")])
        for key in here:
            entry = await self._read(key)
            if entry and there.get(key) != digest(entry[1]):
                self._dirty.add(key)
        self.known = set(there)
        self._ready = True
        if lost:
            logger.info("Brought back %s playlists and settings from the database.", len(lost))
        if self._dirty:
            self._wake.set()

    async def send(self) -> None:
        while self._ready and self._dirty:
            batch: Dict[str, Optional[Tuple[str, str]]] = {}
            size = 0
            for key in sorted(self._dirty)[:AT_ONCE]:
                entry = await self._read(key)
                if entry is None and key not in self._deleted:
                    # Lost in the seconds since it was written. The older copy is better than none.
                    self._dirty.discard(key)
                    continue
                if batch and size + len(entry[1] if entry else "") > LARGEST_BATCH:
                    break
                batch[key] = entry
                size += len(entry[1]) if entry else 0
            if not batch:
                continue
            # Whatever changes from here on is sent with the next round.
            self._dirty -= set(batch)
            self._deleted -= set(batch)
            try:
                await self._ask("POST", {"write": [{"key": key, "kind": entry[0], "value": entry[1]} if entry else {"key": key, "value": None} for key, entry in batch.items()]})
            except BaseException:
                self._dirty |= set(batch)
                self._deleted |= {key for key, entry in batch.items() if entry is None}
                raise
            self.known |= {key for key, entry in batch.items() if entry}
            self.known -= {key for key, entry in batch.items() if not entry}
