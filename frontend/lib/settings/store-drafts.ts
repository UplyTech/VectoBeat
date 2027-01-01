/** Changes that are not in use yet. */
import { createHash } from "node:crypto"
import { TeamError } from "../team/errors"
import type { TeamActor } from "../team/audit"
import { teamDb, type Db } from "../team/tickets"
import { problemOf, secretsToRenew, settingOf } from "./catalog"
import { seal, unseal } from "./seal"
import { loadValues, sealedOf, type Tx, type Values } from "./store-rows"

// ------------------------------------------------------------------ draft
export type Wish = { key: string; value: string | null }

/** Checks and keeps changes that do not count yet. `value: null` means back to the standard. */
export const saveDraft = async (actor: TeamActor, wishes: Wish[], db: Db = teamDb(), now = new Date()) => {
  const loaded = await loadValues(db)
  if (!loaded) throw new TeamError(409, "settings_not_ready")
  const checked = wishes.map(({ key, value }) => {
    const entry = settingOf(key)
    if (!entry) throw new TeamError(400, "setting_unknown")
    const wanted = value?.trim() || null
    const problem = wanted === null ? null : problemOf(entry, wanted)
    if (problem) throw new TeamError(400, "setting_wrong", { key, problem })
    return { entry, wanted }
  })
  await db.$transaction(async (tx: Tx) => {
    for (const { entry, wanted } of checked) {
      const { key } = entry
      const same = wanted === null ? !(key in loaded.values) && !loaded.unreadable.includes(key) : !entry.secret && loaded.values[key] === wanted
      if (same) {
        await tx.settingDraft.deleteMany({ where: { key } })
        continue
      }
      const data = { payload: null, iv: null, tag: null, ...(wanted === null ? {} : seal(key, wanted)), before: null, actorId: actor.discordId, actorName: actor.name?.slice(0, 100) || null, updatedAt: now }
      await tx.settingDraft.upsert({ where: { key }, update: data, create: { key, ...data } })
    }
  })
}

export const dropDraft = async (key: string | null, db: Db = teamDb()) => {
  await db.settingDraft.deleteMany({ where: key ? { key } : {} })
}

export const readDraft = async (db: Db) => ((await db.settingDraft.findMany({ orderBy: { key: "asc" } })) as Db[]).filter((row) => settingOf(row.key))

/** Changes with every change of the draft or of the values, so that nobody applies what they have not seen. */
export const stampOf = (version: number, draft: Db[]) => createHash("sha256").update([version, ...draft.map((row) => `${row.key} ${row.iv ?? "-"}`)].join("\n")).digest("hex").slice(0, 32)

export const withDraft = (values: Values, draft: Db[]): Values => {
  const next = { ...values }
  for (const row of draft) {
    const sealed = sealedOf(row)
    const value = sealed ? unseal(row.key, sealed) : null
    if (sealed && value === null) throw new TeamError(409, "draft_unreadable", { key: row.key })
    if (value === null) delete next[row.key]
    else next[row.key] = value
  }
  return next
}

/** What an address was right before a version, from the history. */
const valueBefore = async (key: string, version: number, now: Values, db: Db): Promise<string> => {
  const change: Db | undefined = (await db.settingChange.findMany({ where: { key, version: { gte: version } }, orderBy: { version: "asc" }, take: 1 }))[0]
  if (!change) return now[key] ?? ""
  return unseal(key, sealedOf(change, "before")) ?? ""
}

/**
 * Secrets that would go to an address they were not entered for. One from the history
 * only goes with the address it had back then.
 */
export const needRenewal = async (now: Values, next: Values, draft: Db[], db: Db): Promise<string[]> => {
  const typed = new Set<string>(draft.filter((row) => row.before === null || row.before === undefined).map((row) => row.key))
  const old = draft.filter((row) => !typed.has(row.key) && row.payload && settingOf(row.key)?.goesTo)
  const keys = new Set(secretsToRenew(now, next, new Set([...typed, ...old.map((row) => row.key as string)])))
  for (const row of old) {
    for (const address of settingOf(row.key)!.goesTo!) {
      const standard = settingOf(address)?.standard ?? ""
      if (((await valueBefore(address, row.before, now, db)) || standard) !== (next[address] || standard)) keys.add(row.key)
    }
  }
  return [...keys]
}

/** The values as they would be, for the test buttons. Refuses if a secret would go to a new address. */
export const valuesWithDraft = async (db: Db = teamDb()): Promise<Values> => {
  const [loaded, draft] = await Promise.all([loadValues(db), readDraft(db)])
  if (!loaded) throw new TeamError(409, "settings_not_ready")
  const next = withDraft(loaded.values, draft)
  const keys = await needRenewal(loaded.values, next, draft, db)
  if (keys.length) throw new TeamError(409, "secret_needed", { keys })
  return next
}

export const draftKeys = async (db: Db = teamDb()) => (await readDraft(db)).map((row) => row.key as string)
