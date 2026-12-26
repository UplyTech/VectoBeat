import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { rateLimitBucket } from "./ip-truncate"
import { logError } from "./utils/error-handling"

/**
 * Abuse guards of the public cancellation button (§ 312k BGB, security
 * review). Counters:
 * - per client: 5 declarations in 10 minutes, IPv4 per address, IPv6 per /64,
 * - per recipient: 3 confirmation mails in 24 hours to the same address,
 * - three separate pools per hour (review round 2, N1), so no pool can use up
 *   another one:
 *   - global: 60 mails to addresses of an account or Stripe customer,
 *   - unknown: 15 mails to addresses without account or Stripe customer,
 *   - support: 60 single copies to our support address (only for known
 *     addresses from clients under their limit; everything else goes into
 *     the hourly digest, see lib/contract-cancellation.ts),
 * - digest and alarm: at most one mail per hour each,
 * - store: 300 declarations per hour in full form from clients that are
 *   over their own limit; above that their declarations are stored compactly
 *   and get no mail (lib/contract-cancellation.ts). Clients under their limit
 *   never count here and always get the full path (review R1).
 *
 * Shared store: Redis (keys "vectobeat:cancel:*", fixed windows with expiry)
 * when REDIS_HOST or REDIS_URL is set. Without Redis, or when it fails, an
 * in-memory store per instance takes over; it evicts by TTL and LRU and never
 * evicts a key that is currently blocked, so a flood of new keys cannot reset
 * a block. If only blocked keys are left, new keys are refused (fail closed).
 */

export const LIMITS = {
  client: { limit: 5, windowMs: 10 * 60 * 1000 },
  recipient: { limit: 3, windowMs: 24 * 60 * 60 * 1000 },
  global: { limit: 60, windowMs: 60 * 60 * 1000 },
  unknown: { limit: 15, windowMs: 60 * 60 * 1000 },
  support: { limit: 60, windowMs: 60 * 60 * 1000 },
  digest: { limit: 1, windowMs: 60 * 60 * 1000 },
  alarm: { limit: 1, windowMs: 60 * 60 * 1000 },
  store: { limit: 300, windowMs: 60 * 60 * 1000 },
} as const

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

export const REDIS_PREFIX = "vectobeat:cancel:"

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

/**
 * Review N7c: the same connection settings as the bot (bot/config.yml):
 * REDIS_DB selects the database, REDIS_CA_PATH switches on TLS with that CA.
 * With REDIS_URL, a database in the URL path wins over REDIS_DB.
 */
export const redisOptionsFromEnv = (
  env: Record<string, string | undefined> = process.env,
  readCa: (file: string) => Buffer | string = (file) => readFileSync(file),
) => {
  const base = { enableOfflineQueue: false, maxRetriesPerRequest: 1, lazyConnect: false }
  const db = env.REDIS_DB !== undefined && env.REDIS_DB !== "" ? Number(env.REDIS_DB) : undefined
  const tls = env.REDIS_CA_PATH ? { ca: readCa(env.REDIS_CA_PATH), ...(env.REDIS_HOST ? { servername: env.REDIS_HOST } : {}) } : undefined
  const common = { ...base, ...(db !== undefined && Number.isInteger(db) && db >= 0 ? { db } : {}), ...(tls ? { tls } : {}) }
  if (env.REDIS_URL) {
    const fromPath = /^rediss?:\/\/[^/]+\/(\d+)/.exec(env.REDIS_URL)
    if (fromPath) delete (common as { db?: number }).db
    return { url: env.REDIS_URL, options: common }
  }
  return {
    url: null,
    options: {
      host: env.REDIS_HOST,
      port: Number(env.REDIS_PORT) || 6379,
      password: env.REDIS_PASSWORD || undefined,
      ...common,
    },
  }
}

const memory = createMemoryStore()
let store: CounterStore | null = null

const defaultStore = (): CounterStore => {
  if (store) return store
  store = memory
  if (process.env.REDIS_URL || process.env.REDIS_HOST) {
    try {
      // Loaded lazily so tests and builds without Redis never open a connection.
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { Redis } = require("ioredis") as typeof import("ioredis")
      const { url, options } = redisOptionsFromEnv()
      const client = url ? new Redis(url, options) : new Redis(options)
      // Not silent: say once that the counters fall back to this instance.
      let warned = false
      client.on("error", (error: unknown) => {
        if (warned) return
        warned = true
        logError("[VectoBeat] Cancellation rate limit: Redis connection failed, counting per instance until it is back", error)
      })
      client.on("ready", () => {
        warned = false
      })
      store = createRedisStore(client, memory)
    } catch (error) {
      logError("[VectoBeat] Cancellation rate limit: Redis client not available, using memory", error)
    }
  }
  return store
}

/** Test hook: use this store (null = default again) and forget memory counts. */
export const useCancellationStore = (next: CounterStore | null) => {
  store = next
  memory.clear()
}

const hashed = (value: string) => createHash("sha256").update(value.trim().toLowerCase()).digest("hex").slice(0, 32)

/** Per client address; IPv6 counted per /64. */
export const allowClient = (ip: string | null | undefined, now = Date.now()) =>
  defaultStore().hit(`ip:${rateLimitBucket(ip)}`, LIMITS.client.limit, LIMITS.client.windowMs, now)

/** Per recipient address (hashed, so Redis holds no address) and the global cap for outgoing mails. */
export type MailQuota = "ok" | "recipient" | "pool"

/** Like allowMailTo, but says which counter refused: the recipient or the pool. */
export const mailQuota = async (email: string, now = Date.now(), options: { known?: boolean } = {}): Promise<MailQuota> => {
  const current = defaultStore()
  if (!(await current.hit(`rcpt:${hashed(email)}`, LIMITS.recipient.limit, LIMITS.recipient.windowMs, now))) return "recipient"
  // Addresses without account have their own smaller pool (automatic review).
  const pool = options.known === false
    ? await current.hit("global-unknown", LIMITS.unknown.limit, LIMITS.unknown.windowMs, now)
    : await current.hit("global", LIMITS.global.limit, LIMITS.global.windowMs, now)
  return pool ? "ok" : "pool"
}

export const allowMailTo = async (email: string, now = Date.now(), options: { known?: boolean } = {}) =>
  (await mailQuota(email, now, options)) === "ok"

/** Own pool for the single copies to our support address. */
export const allowSupportMail = (now = Date.now()) =>
  defaultStore().hit("support", LIMITS.support.limit, LIMITS.support.windowMs, now)

/** At most one support digest per hour. */
export const allowSupportDigest = (now = Date.now()) =>
  defaultStore().hit("digest", LIMITS.digest.limit, LIMITS.digest.windowMs, now)

/** Declarations per hour stored in full form from blocked clients (review N7d, R1). */
export const allowStoreFull = (now = Date.now()) =>
  defaultStore().hit("store", LIMITS.store.limit, LIMITS.store.windowMs, now)

/** At most one alarm per hour when the pool for real customers is empty. */
export const allowPoolAlarm = (now = Date.now(), kind: "pool" | "store" = "pool") =>
  defaultStore().hit(kind === "pool" ? "alarm" : `alarm:${kind}`, LIMITS.alarm.limit, LIMITS.alarm.windowMs, now)
