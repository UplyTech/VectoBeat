import { createPool, type Pool, type PoolConnection } from "mariadb"
import { databaseOptions } from "./database-url.mjs"

/**
 * The pool of the driver, except that a call fails at once when the database cannot be reached. The driver
 * alone lets every call wait for `acquireTimeout` and pauses longer after each failure, so that pages with
 * several queries would hang for minutes while the database restarts.
 */
export const openPool = (address: string, create: typeof createPool = createPool) => {
  // A short initializationTimeout: the pool reports the first failed attempt instead of trying silently for 30 seconds.
  const options = { ...databaseOptions(address), prepareCacheLength: 0, initializationTimeout: 100 }
  let current: { pool: Pool; waiting: Set<(reason: unknown) => void> } | null = null
  let ended = false

  const opened = () => {
    if (current) return current
    const made = { pool: create(options), waiting: new Set<(reason: unknown) => void>() }
    made.pool.on("error" as never, ((error: Error & { cause?: unknown }) => {
      if (made.pool.totalConnections() > 0) return
      // The next call starts afresh, without the pauses of this pool.
      if (current === made) current = null
      for (const reject of made.waiting) reject(error.cause ?? error)
      made.waiting.clear()
      made.pool.end().catch(() => undefined)
    }) as never)
    current = made
    return made
  }

  const getConnection = () =>
    new Promise<PoolConnection>((resolve, reject) => {
      if (ended) return reject(new Error("the database pool is closed"))
      const { pool, waiting } = opened()
      waiting.add(reject)
      pool.getConnection().then(
        (connection) => {
          // No longer waiting: the caller has already been told that it failed.
          if (waiting.delete(reject)) resolve(connection)
          else void connection.release()
        },
        (error) => {
          waiting.delete(reject)
          reject(error)
        },
      )
    })

  const once =
    (name: "query" | "execute") =>
    async (...args: unknown[]) => {
      const connection = await getConnection()
      try {
        return await (connection[name] as (..._args: unknown[]) => Promise<unknown>)(...args)
      } finally {
        await connection.release()
      }
    }

  return {
    getConnection,
    query: once("query"),
    execute: once("execute"),
    end: async () => {
      ended = true
      await current?.pool.end()
    },
  } as unknown as Pool
}
