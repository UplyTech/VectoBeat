"""Redis in memory, with just the commands the services use. Transactions notice changes like the real one."""

from fnmatch import fnmatchcase

from redis import WatchError


class FakeRedis:
    def __init__(self):
        self.lists, self.hashes, self.keys, self.sets = {}, {}, {}, {}
        self.ttl = {}
        self.versions = {}

    def _touch(self, key):
        self.versions[key] = self.versions.get(key, 0) + 1

    @property
    def _stores(self):
        return (self.lists, self.hashes, self.keys, self.sets)

    # ---------------------------------------------------------------- keys
    async def get(self, key):
        return self.keys.get(key)

    async def set(self, key, value, nx=False, ex=None):
        if nx and key in self.keys:
            return None
        self.keys[key] = value
        self.ttl.pop(key, None)
        if ex:
            self.ttl[key] = ex
        self._touch(key)
        return True

    async def getdel(self, key):
        value = self.keys.pop(key, None)
        self._touch(key)
        return value

    async def exists(self, key):
        return int(any(key in store for store in self._stores))

    async def delete(self, *keys):
        found = 0
        for key in keys:
            found += any(store.pop(key, None) is not None for store in self._stores)
            self._touch(key)
        return found

    async def expire(self, key, seconds):
        if not await self.exists(key):
            return 0
        self.ttl[key] = seconds
        return 1

    async def persist(self, key):
        return int(self.ttl.pop(key, None) is not None)

    async def scan_iter(self, match=None, **_options):
        for key in [key for store in self._stores for key in store]:
            if match is None or fnmatchcase(key, match):
                yield key

    # ---------------------------------------------------------------- lists
    async def lpush(self, key, value):
        self.lists.setdefault(key, []).insert(0, value)
        self._touch(key)

    async def ltrim(self, key, start, end):
        self.lists[key] = self.lists[key][start : end + 1]
        self._touch(key)

    async def lrange(self, key, start, end):
        return self.lists.get(key, [])[start : None if end == -1 else end + 1]

    async def lset(self, key, index, value):
        self.lists[key][index] = value
        self._touch(key)

    # ---------------------------------------------------------------- hashes
    async def hvals(self, key):
        return list(self.hashes.get(key, {}).values())

    async def hget(self, key, field):
        return self.hashes.get(key, {}).get(field)

    async def hgetall(self, key):
        return dict(self.hashes.get(key, {}))

    async def hkeys(self, key):
        return list(self.hashes.get(key, {}))

    async def hexists(self, key, field):
        return field in self.hashes.get(key, {})

    async def hlen(self, key):
        return len(self.hashes.get(key, {}))

    async def hset(self, key, field=None, value=None, mapping=None):
        self.hashes.setdefault(key, {}).update({**({field: value} if field is not None else {}), **(mapping or {})})
        self._touch(key)

    async def hsetnx(self, key, field, value):
        if field not in self.hashes.setdefault(key, {}):
            self.hashes[key][field] = value
            self._touch(key)

    async def hincrby(self, key, field, amount=1):
        entry = self.hashes.setdefault(key, {})
        entry[field] = str(int(entry.get(field, 0)) + amount)
        self._touch(key)

    async def hdel(self, key, *fields):
        entry = self.hashes.get(key, {})
        for field in fields:
            entry.pop(field, None)
        if not entry:
            self.hashes.pop(key, None)
        self._touch(key)

    # ---------------------------------------------------------------- sets
    async def sadd(self, key, *values):
        self.sets.setdefault(key, set()).update(values)
        self._touch(key)

    async def smembers(self, key):
        return set(self.sets.get(key, set()))

    # ---------------------------------------------------------------- transactions
    def pipeline(self, transaction=True):
        return Pipeline(self)


class Pipeline:
    def __init__(self, redis):
        self.redis = redis
        self.reset()

    def reset(self):
        self.watched, self.queued, self.direct = {}, [], False

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_error):
        self.reset()

    async def watch(self, *keys):
        self.direct = True
        self.watched.update({key: self.redis.versions.get(key, 0) for key in keys})

    def multi(self):
        self.direct = False

    def __getattr__(self, name):
        command = getattr(self.redis, name)

        def call(*args, **options):
            if self.direct:
                return command(*args, **options)
            self.queued.append((command, args, options))
            return self

        return call

    async def execute(self):
        changed = any(self.redis.versions.get(key, 0) != version for key, version in self.watched.items())
        queued = self.queued
        self.reset()
        if changed:
            raise WatchError
        return [await command(*args, **options) for command, args, options in queued]
