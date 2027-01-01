"""Which entries belong to the bot and which are kept for good."""

from __future__ import annotations

import hashlib
from typing import Any, Tuple

from redis import RedisError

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
