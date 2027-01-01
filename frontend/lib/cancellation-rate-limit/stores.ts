/** Counts in memory or in Redis. */
import { logError } from "../utils/error-handling"

export type CounterStore = {
  hit: (key: string, limit: number, windowMs: number, now: number) => Promise<boolean>
}

type Entry = { times: number[]; limit: number; windowMs: number }

export const createMemoryStore = (maxKeys = 10_000): CounterStore & { size: () => number; clear: () => void } => {
  const entries = new Map<string, Entry>()
  const recent = (entry: Entry, now: number) => entry.times.filter((time) => now - time < entry.windowMs)
  const makeRoom = (now: number) => {
    for (const [key, entry] of entries) {
      if (entries.size < maxKeys) return true
      const times = recent(entry, now)
      // Blocked keys stay; expired or unblocked ones go, oldest first (LRU).
      if (times.length < entry.limit) entries.delete(key)
    }
    return entries.size < maxKeys
  }
  return {
    size: () => entries.size,
    clear: () => entries.clear(),
    hit: async (key, limit, windowMs, now) => {
      const existing = entries.get(key)
      if (!existing && entries.size >= maxKeys && !makeRoom(now)) return false
      const entry: Entry = existing ?? { times: [], limit, windowMs }
      entry.times = recent(entry, now)
      entry.limit = limit
      entry.windowMs = windowMs
      // Re-insert so the Map order is least recently used first.
      entries.delete(key)
      entries.set(key, entry)
      if (entry.times.length >= limit) return false
      entry.times.push(now)
      return true
    },
  }
}

type RedisLike = {
  incr: (key: string) => Promise<number>
  pexpire: (key: string, ms: number) => Promise<unknown>
}

/** Below the common prefix of lib/redis-options.ts. */
export const REDIS_PREFIX = "cancel:"

/** Fixed window per key in Redis; falls back to the memory store on any error. */
export const createRedisStore = (client: RedisLike, fallback: CounterStore): CounterStore => ({
  hit: async (key, limit, windowMs, now) => {
    try {
      const redisKey = `${REDIS_PREFIX}${key}:${Math.floor(now / windowMs)}`
      const count = await client.incr(redisKey)
      if (count === 1) await client.pexpire(redisKey, windowMs)
      return count <= limit
    } catch (error) {
      logError("[VectoBeat] Cancellation rate limit: Redis unavailable, using memory", error)
      return fallback.hit(key, limit, windowMs, now)
    }
  },
})
