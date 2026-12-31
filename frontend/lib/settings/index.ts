import { settingOf, SETTINGS } from "./catalog"

/**
 * The settings as the rest of the website reads them: setting("SMTP_HOST"), without waiting.
 *
 * - "env": nothing was started, as in tests, scripts and while building. process.env counts.
 * - "waiting": started, but the database has not answered yet. The standard counts for everything
 *   that is managed here, never an old value from the .env.
 * - "ready": the values from the database. They stay when the database goes away.
 *
 * Kept on globalThis, because Next.js loads modules several times in the same process.
 */
export type Env = Record<string, string | undefined>
export type Snapshot = {
  mode: "env" | "waiting" | "ready"
  version: number
  values: Readonly<Record<string, string>>
  /** Stored, but not readable with the present DATA_ENCRYPTION_KEY. */
  unreadable: readonly string[]
  /** Version with which this process has started. */
  startedWith: number | null
}
type Held = Snapshot & { env: Env | null }

const HOLDER = Symbol.for("vectobeat.settings")
const holder = globalThis as unknown as Record<symbol, Held | undefined>
const FROM_ENV: Held = { mode: "env", version: 0, values: {}, unreadable: [], startedWith: null, env: null }

const held = (): Held => holder[HOLDER] ?? FROM_ENV
export const snapshot = (): Snapshot => held()

export const takeSnapshot = (next: Pick<Snapshot, "mode"> & Partial<Pick<Snapshot, "version" | "values" | "unreadable">>) => {
  const { version = 0, values = {}, unreadable = [], mode } = next
  const startedWith = mode === "ready" ? held().startedWith ?? version : null
  holder[HOLDER] = { mode, version, values: Object.freeze({ ...values }), unreadable, startedWith, env: null }
}
/** Back to process.env, for tests. */
export const forgetSnapshot = () => {
  delete holder[HOLDER]
}

/** The value of one setting, or undefined when the standard counts. */
export const setting = (key: string): string | undefined => {
  const entry = settingOf(key)
  if (!entry) throw new Error(`${key} is not in the settings catalog`)
  const { mode, values } = held()
  if (mode !== "env") return values[key] || undefined
  return [key, ...(entry.aliases ?? [])].map((name) => process.env[name]).find(Boolean)
}

/** The same for functions that take a whole environment: process.env, with the managed values from here. */
export const settingsEnv = (): Env => {
  const now = held()
  if (now.mode === "env") return process.env
  if (!now.env) {
    const env: Env = { ...process.env }
    for (const entry of SETTINGS) for (const name of [entry.key, ...(entry.aliases ?? [])]) delete env[name]
    now.env = Object.freeze(Object.assign(env, now.values))
  }
  return now.env
}
