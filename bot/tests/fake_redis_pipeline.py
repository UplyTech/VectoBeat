"""Several commands at once for the stand-in of Redis."""

from redis import WatchError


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
