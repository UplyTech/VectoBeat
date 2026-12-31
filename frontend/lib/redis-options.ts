import { readFileSync } from "node:fs"

/**
 * One description of the connection for every client of the website, the same as the bot has
 * (bot/config.yml): REDIS_USERNAME is for a Redis whose user `default` is switched off, REDIS_DB selects
 * the database, REDIS_CA_PATH switches on TLS with that CA. With REDIS_URL, a user, password and database
 * in the address win.
 */
/** All keys lie below it, so that a user can be limited to `vectobeat:*` in a shared Redis. */
export const KEY_PREFIX = "vectobeat:"

export const redisOptionsFromEnv = (
  env: Record<string, string | undefined> = process.env,
  readCa: (file: string) => Buffer | string = (file) => readFileSync(file),
) => {
  const base = { enableOfflineQueue: false, maxRetriesPerRequest: 1, lazyConnect: false, keyPrefix: KEY_PREFIX }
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
      username: env.REDIS_USERNAME || undefined,
      password: env.REDIS_PASSWORD || undefined,
      ...common,
    },
  }
}
