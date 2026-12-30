import { getPrismaClient } from "../prisma"
import { logError } from "../utils/error-handling"
import { askUplytech, UplytechError, type ClientDeps } from "./client"
import { PRODUCT, uplytech, type UplytechConfig } from "./config"
import { note, sharedStore } from "./store"

/**
 * What UplyTech hears from us, as little as possible: no names, no addresses, no texts.
 * Events wait in `uplytech_events` until they have arrived, so nothing here waits for the API.
 */
export type UplytechEvents = {
  "server.joined": Record<string, never>
  "plan.changed": { guild_id: string; tier: string; status: string; until: string | null }
  "ticket.created": { ticket_id: string; source: string; priority: string }
  "incident.started": { kind: "bot-away" | "same-error"; servers?: number }
  "incident.ended": { kind: "bot-away" }
}

type Db = Record<string, any>
type Deps = { config?: UplytechConfig | null; db?: Db | null }
const configOf = (deps: Deps) => (deps.config === undefined ? uplytech() : deps.config)
const dbOf = (deps: Deps): Db | null => (deps.db === undefined ? (getPrismaClient() as Db | null) : deps.db)

/** Never throws: what it is called from has something more important to do. */
export const tellUplytech = async <E extends keyof UplytechEvents>(event: E, data: UplytechEvents[E], deps: Deps = {}): Promise<void> => {
  if (!configOf(deps)?.eventsPath) return
  try {
    await dbOf(deps)?.uplytechEvent.create({ data: { event, data } })
  } catch (error) {
    logError("[VectoBeat] Event for UplyTech not stored:", error)
  }
}

const TRIES = 10
const BATCH = 20
const LOCK_MS = 5 * 60_000
/** 2, 4, 8 … minutes, at most six hours. Ten tries take a good day. */
const waitFor = (tries: number) => Math.min(2 ** tries, 360) * 60_000

/** Sends what is due. Each row is locked first, so several instances do not send it twice at once. */
export const sendEvents = async (deps: Deps & { now?: Date; client?: ClientDeps } = {}): Promise<number> => {
  const config = configOf(deps)
  const db = dbOf(deps)
  if (!config?.eventsPath || !db) return 0
  const now = deps.now ?? new Date()
  const rows: Db[] = await db.uplytechEvent.findMany({ where: { nextAt: { lte: now } }, orderBy: { createdAt: "asc" }, take: BATCH })
  let sent = 0
  for (const row of rows) {
    const { count } = await db.uplytechEvent.updateMany({ where: { id: row.id, nextAt: row.nextAt }, data: { nextAt: new Date(now.getTime() + LOCK_MS) } })
    if (!count) continue
    try {
      await askUplytech(
        { name: "events", path: config.eventsPath, body: { id: row.id, event: row.event, product: PRODUCT, created_at: new Date(row.createdAt).toISOString(), data: row.data }, headers: { "Idempotency-Key": row.id } },
        { ...deps.client, config },
      )
      await db.uplytechEvent.deleteMany({ where: { id: row.id } })
      void note("event", row.event, deps.client?.store ?? sharedStore)
      sent += 1
    } catch (error) {
      if (!(error instanceof UplytechError)) throw error
      // Nothing was sent, so it does not count as a try, and the others would not arrive either.
      if (error.code === "paused") {
        await db.uplytechEvent.updateMany({ where: { id: row.id }, data: { nextAt: new Date(now.getTime() + 60_000) } })
        break
      }
      const tries = row.tries + 1
      if (tries >= TRIES) {
        logError("[VectoBeat] Event for UplyTech given up:", new Error(`${row.event}: ${error.code}`))
        await db.uplytechEvent.deleteMany({ where: { id: row.id } })
      } else await db.uplytechEvent.updateMany({ where: { id: row.id }, data: { tries, nextAt: new Date(now.getTime() + waitFor(tries)) } })
    }
  }
  return sent
}

export const waitingEvents = async (db: Db): Promise<number> => db.uplytechEvent.count({})
