/** Settings as they are stored. */
import { TeamError } from "../team/errors"
import { teamDb, type Db } from "../team/tickets"
import { fromEnv, settingOf, SETTINGS } from "./catalog"
import type { Env } from "./index"
import { seal, unseal, type Sealed } from "./seal"

/** Settings in the database: values, the draft everybody of the team shares, and the history. */
export const ROW = 1

export type Values = Record<string, string>
export type Tx = Db

export const sealedOf = (row: Db | null | undefined, prefix = ""): Partial<Sealed> | null => {
  const name = (part: string) => (prefix ? `${prefix}${part[0].toUpperCase()}${part.slice(1)}` : part)
  return row?.[name("payload")] ? { payload: row[name("payload")], iv: row[name("iv")], tag: row[name("tag")] } : null
}

export const columns = (prefix: "before" | "after", sealed: Partial<Sealed> | null) => ({ [`${prefix}Payload`]: sealed?.payload ?? null, [`${prefix}Iv`]: sealed?.iv ?? null, [`${prefix}Tag`]: sealed?.tag ?? null })

// ------------------------------------------------------------------ values
export type Loaded = { version: number; values: Values; unreadable: string[] }

/** Null: nothing was ever taken over, so the .env still counts. */
export const loadValues = async (db: Db = teamDb()): Promise<Loaded | null> => {
  const [state, rows] = (await db.$transaction([db.settingState.findUnique({ where: { id: ROW } }), db.settingValue.findMany()])) as [Db | null, Db[]]
  if (!state) return null
  const values: Values = {}
  const unreadable: string[] = []
  for (const row of rows) {
    if (!settingOf(row.key)) continue
    const value = unseal(row.key, sealedOf(row) as Sealed)
    if (value === null) unreadable.push(row.key)
    else values[row.key] = value
  }
  return { version: state.version, values, unreadable }
}

/**
 * Copies values from the .env, each setting once in its life. Settings that are added to the catalog
 * later are taken over with the first start that knows them. Returns the names, never values.
 */
export const takeOver = async (db: Db = teamDb(), env: Env = process.env): Promise<string[]> => {
  const state: Db | null = await db.settingState.findUnique({ where: { id: ROW } })
  const done = new Set<string>(Array.isArray(state?.takenOver) ? state.takenOver : [])
  const open = SETTINGS.filter((entry) => !done.has(entry.key))
  if (!open.length) return []
  const found = open.flatMap((entry) => {
    const raw = [entry.key, ...(entry.aliases ?? [])].map((name) => env[name]).find((value) => value?.trim())
    return raw ? [{ key: entry.key, sealed: seal(entry.key, fromEnv(entry, raw)) }] : []
  })
  const version = (state?.version ?? 0) + 1
  const takenOver = [...done, ...open.map((entry) => entry.key)]
  await db.$transaction(async (tx: Tx) => {
    // Two processes may start at the same time. The second one fails here and only reads.
    if (!state) await tx.settingState.create({ data: { id: ROW, version, takenOver } })
    else if (!(await tx.settingState.updateMany({ where: { id: ROW, version: state.version }, data: { version, takenOver } })).count) throw new TeamError(409, "changed_meanwhile")
    if (!found.length) return
    await tx.settingRevision.create({ data: { version, kind: "env" } })
    await tx.settingValue.createMany({ data: found.map(({ key, sealed }) => ({ key, ...sealed })) })
    await tx.settingChange.createMany({ data: found.map(({ key, sealed }) => ({ version, key, ...columns("after", sealed) })) })
  })
  return found.map(({ key }) => key)
}
