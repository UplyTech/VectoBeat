import { getPrismaClient } from "../prisma"
import type { Db } from "../team/tickets"
import { logError } from "../utils/error-handling"
import { KEY_PREFIX } from "../redis-options"
import { SETTINGS } from "./catalog"
import { snapshot, takeSnapshot, type Env } from "./index"
import { canSeal } from "./seal"
import { loadValues, takeOver } from "./store"

/** Keeps the settings of this process up to date: at the start, after "Apply" through Redis, and once a minute in any case. */
// Channels do not get the key prefix by themselves.
const CHANNEL = `${KEY_PREFIX}settings`
const EVERY_MS = 60_000
const RETRY_MS = 5_000
const START_MS = 15_000

const codeOf = (error: unknown) => (error as { code?: unknown } | null)?.code
/** The migration has not run yet, so nothing can have been taken over. */
const noTables = (error: unknown) => codeOf(error) === "P2021"

/** Reads the values again. False: nothing was ever taken over. An error leaves the present values as they are. */
export const refreshSettings = async (db?: Db): Promise<boolean> => {
  const loaded = await loadValues(db)
  if (!loaded) return false
  // Two answers can overtake each other.
  if (snapshot().mode !== "ready" || loaded.version >= snapshot().version) takeSnapshot({ mode: "ready", ...loaded })
  return true
}

const namesInEnv = (env: Env) => SETTINGS.flatMap((entry) => [entry.key, ...(entry.aliases ?? [])]).filter((name) => env[name]?.trim() && !name.startsWith("NEXT_PUBLIC_"))

/** The first contact with the database. True once it is settled where the values come from. */
export const settle = async (db: Db | null, env: Env = process.env, say: (_line: string) => void = console.info): Promise<boolean> => {
  if (!db) {
    takeSnapshot({ mode: "env" })
    return true
  }
  if (!canSeal()) {
    if (await db.settingState.findUnique({ where: { id: 1 } })) {
      logError("[VectoBeat] DATA_ENCRYPTION_KEY is missing, so the settings cannot be read. Standard values count.", null)
      return false
    }
    takeSnapshot({ mode: "env" })
    say("[VectoBeat] DATA_ENCRYPTION_KEY is missing. Settings come from .env and cannot be changed in the Control Panel.")
    return true
  }
  const taken = await takeOver(db, env).catch((error: unknown) => {
    // Another process was faster.
    if (codeOf(error) === "P2002" || codeOf(error) === "changed_meanwhile") return [] as string[]
    throw error
  })
  if (!(await refreshSettings(db))) return false
  if (taken.length) say(`[VectoBeat] Taken over from .env once, from now on the Control Panel counts: ${taken.join(", ")}`)
  const ignored = namesInEnv(env).filter((name) => !taken.includes(name))
  if (ignored.length) say(`[VectoBeat] Ignored in .env, the Control Panel counts: ${ignored.join(", ")}`)
  const { unreadable } = snapshot()
  if (unreadable.length) logError(`[VectoBeat] These settings cannot be read with the present DATA_ENCRYPTION_KEY, their standard counts: ${unreadable.join(", ")}`, null)
  return true
}

/** Tells the other processes. They look by themselves within a minute if Redis is away. */
export const announceSettings = async (version: number) => {
  try {
    const { sharedRedis } = await import("../rate-limit")
    await sharedRedis.publish(CHANNEL, String(version))
  } catch {
    // see above
  }
}

const listen = async () => {
  const { sharedRedis } = await import("../rate-limit")
  const ear = sharedRedis.duplicate({ enableOfflineQueue: true, maxRetriesPerRequest: null })
  ear.on("error", () => undefined)
  ear.on("message", () => void refreshSettings().catch((error) => logError("[VectoBeat] Settings not renewed:", error)))
  await ear.subscribe(CHANNEL)
}

const STARTED = Symbol.for("vectobeat.settings.started")

/** Called once by instrumentation.ts, before anything else reads a setting. Waits a moment for the database, not forever. */
export const startSettings = async () => {
  const flags = globalThis as unknown as Record<symbol, boolean | undefined>
  if (flags[STARTED]) return
  flags[STARTED] = true
  takeSnapshot({ mode: "waiting" })
  let told = false
  const attempt = async (): Promise<boolean> => {
    try {
      return await settle(getPrismaClient() as unknown as Db | null)
    } catch (error) {
      if (noTables(error)) {
        takeSnapshot({ mode: "env" })
        if (!told) logError("[VectoBeat] The tables of the settings are missing, so .env counts. Please run the migrations (prisma migrate deploy).", null)
      } else if (!told) {
        logError("[VectoBeat] Settings not loaded, standard values count until the database answers:", new Error(String(codeOf(error) ?? (error as Error)?.name ?? "unknown")))
      }
      told = true
      return false
    }
  }
  const keepUp = async (settled: boolean) => {
    const next = settled ? await refreshSettings().then(() => true, () => true) : await attempt()
    setTimeout(() => void keepUp(next), next ? EVERY_MS : RETRY_MS).unref?.()
  }
  const first = attempt()
  void first.then((settled) => setTimeout(() => void keepUp(settled), settled ? EVERY_MS : RETRY_MS).unref?.())
  void listen().catch(() => undefined)
  await Promise.race([first, new Promise((resolve) => setTimeout(resolve, START_MS).unref?.())])
}
