/** What several instances share about the connection: plans, times, used assertions. */
export type Store = {
  get: (_key: string) => Promise<string | null>
  set: (_key: string, _value: string, _seconds: number) => Promise<void>
  /** True for the first one within this time. Throws when it cannot know. */
  once: (_key: string, _seconds: number) => Promise<boolean>
  put: (_name: string, _field: string, _value: string | null) => Promise<void>
  all: (_name: string) => Promise<Record<string, string>>
}

const LONGEST = 5000

export const memoryStore = (now: () => number = Date.now): Store => {
  const values = new Map<string, { value: string; until: number }>()
  const lists = new Map<string, Map<string, string>>()
  const live = (key: string) => {
    const entry = values.get(key)
    if (entry && entry.until <= now()) values.delete(key)
    return values.get(key)
  }
  const keep = (key: string, value: string, seconds: number) => {
    values.delete(key)
    values.set(key, { value, until: now() + seconds * 1000 })
    if (values.size > LONGEST) values.delete(values.keys().next().value!)
  }
  return {
    get: async (key) => live(key)?.value ?? null,
    set: async (key, value, seconds) => keep(key, value, seconds),
    once: async (key, seconds) => {
      if (live(key)) return false
      keep(key, "1", seconds)
      return true
    },
    put: async (name, field, value) => {
      const list = lists.get(name) ?? new Map<string, string>()
      lists.set(name, list)
      if (value === null) list.delete(field)
      else list.set(field, value)
    },
    all: async (name) => Object.fromEntries(lists.get(name) ?? []),
  }
}

const PREFIX = "uplytech:"
const spare = memoryStore()
// Loaded on first use, because the module opens a connection to Redis.
const redis = async () => (await import("../rate-limit")).sharedRedis
/** While Redis is away each instance remembers for itself. */
const orSpare = async <T>(work: () => Promise<T>, instead: () => Promise<T>): Promise<T> => {
  try {
    return await work()
  } catch {
    return instead()
  }
}

export const sharedStore: Store = {
  get: (key) => orSpare(async () => (await redis()).get(PREFIX + key), () => spare.get(key)),
  set: (key, value, seconds) => orSpare(async () => void (await (await redis()).set(PREFIX + key, value, "EX", seconds)), () => spare.set(key, value, seconds)),
  // No spare: an assertion that another instance has already seen would pass.
  once: async (key, seconds) => Boolean(await (await redis()).set(PREFIX + key, "1", "EX", seconds, "NX")),
  put: (name, field, value) =>
    orSpare(async () => {
      const client = await redis()
      if (value === null) await client.hdel(PREFIX + name, field)
      else await client.hset(PREFIX + name, field, value)
    }, () => spare.put(name, field, value)),
  all: (name) => orSpare(async () => (await redis()).hgetall(PREFIX + name), () => spare.all(name)),
}

export const NOTES = "notes"
export type Note = "ok" | "trouble" | "webhook" | "central" | "event" | "plan-name"
/** When something last happened, for the page of the team. Never throws. */
export const note = (what: Note, detail = "", store: Store = sharedStore, now = Date.now()) =>
  store.put(NOTES, what, JSON.stringify({ at: new Date(now).toISOString(), detail: detail.slice(0, 80) })).catch(() => undefined)
