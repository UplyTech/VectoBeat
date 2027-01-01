import { TeamError } from "../team/errors"
import type { TeamActor } from "../team/audit"
import { teamDb, type Db } from "../team/tickets"
import { problemOf, settingOf, SETTINGS, tailOf, type Setting } from "./catalog"
import { unseal, type Sealed } from "./seal"
import { loadValues, ROW, sealedOf, columns, type Tx, type Loaded } from "./store-rows"
import { readDraft, stampOf, withDraft, needRenewal } from "./store-drafts"
import { tidyHistory, HISTORY } from "./store-history"

export { loadValues, takeOver } from "./store-rows"
export type { Loaded } from "./store-rows"
export { saveDraft, dropDraft, valuesWithDraft, draftKeys } from "./store-drafts"
export type { Wish } from "./store-drafts"
export { HISTORY, tidyHistory, undoRevision } from "./store-history"

// ------------------------------------------------------------------ applying
/** Makes the draft count. Everything or nothing. */
export const applyDraft = async (actor: TeamActor, stamp: unknown, db: Db = teamDb(), now = new Date()): Promise<{ version: number; keys: string[] }> => {
  const result = await db.$transaction(async (tx: Tx) => {
    const [loaded, draft] = [await loadValues(asPlain(tx)), await readDraft(tx)]
    if (!loaded) throw new TeamError(409, "settings_not_ready")
    if (!draft.length) throw new TeamError(409, "nothing_to_apply")
    if (stamp !== stampOf(loaded.version, draft)) throw new TeamError(409, "changed_meanwhile")
    const next = withDraft(loaded.values, draft)
    const keys = await needRenewal(loaded.values, next, draft, tx)
    if (keys.length) throw new TeamError(409, "secret_needed", { keys })

    const version = loaded.version + 1
    if (!(await tx.settingState.updateMany({ where: { id: ROW, version: loaded.version }, data: { version } })).count) throw new TeamError(409, "changed_meanwhile")
    await tx.settingRevision.create({ data: { version, kind: "panel", actorId: actor.discordId, actorName: actor.name?.slice(0, 100) || null, createdAt: now } })
    for (const row of draft) {
      const key = row.key as string
      const [old, fresh] = [sealedOf(await tx.settingValue.findUnique({ where: { key } })), sealedOf(row)]
      await tx.settingChange.createMany({ data: [{ version, key, ...columns("before", old), ...columns("after", fresh) }] })
      if (fresh) await tx.settingValue.upsert({ where: { key }, update: { ...fresh, updatedAt: now }, create: { key, ...fresh, updatedAt: now } })
      else await tx.settingValue.deleteMany({ where: { key } })
      // With its IV: what somebody has changed in this very moment stays in the draft.
      await tx.settingDraft.deleteMany({ where: { key, iv: row.iv ?? null } })
    }
    return { version, keys: draft.map((row) => row.key as string) }
  })
  await tidyHistory(db, now)
  return result
}

/** loadValues asks inside a transaction of its own, which does not exist within another one. */
const asPlain = (tx: Tx): Db => new Proxy(tx, { get: (target, name) => (name === "$transaction" ? (work: Promise<unknown>[]) => Promise.all(work) : target[name as string]) })

// ------------------------------------------------------------------ the page
/** What may leave the server about a value: a secret shows its end at most. */
export type Shown = { set: false } | { set: true; value?: string; tail?: string; wrong?: true; unreadable?: true }

export const show = (entry: Setting, value: string | null | undefined, unreadable = false): Shown => {
  if (unreadable) return { set: true, unreadable: true }
  if (!value) return { set: false }
  const wrong = problemOf(entry, value) ? { wrong: true as const } : {}
  return entry.secret ? { set: true, tail: tailOf(entry, value), ...wrong } : { set: true, value, ...wrong }
}

const showSealed = (entry: Setting, sealed: Partial<Sealed> | null) => {
  const value = sealed ? unseal(entry.key, sealed) : null
  return show(entry, value, Boolean(sealed) && value === null)
}

/** Settings that changed after a process has started, among those it reads only then. */
const waitingFor = async (reader: "website" | "bot", since: number | null, db: Db): Promise<string[]> => {
  if (since === null) return []
  const changes: Db[] = await db.settingChange.findMany({ where: { version: { gt: since } } })
  return [...new Set(changes.map((change) => change.key as string))].filter((key) => settingOf(key)?.restart?.includes(reader)).sort()
}

export const readPage = async (startedWith: number | null, db: Db = teamDb()) => {
  const [loaded, draft, state, revisions]: [Loaded | null, Db[], Db | null, Db[]] = await Promise.all([
    loadValues(db), readDraft(db), db.settingState.findUnique({ where: { id: ROW } }), db.settingRevision.findMany({ orderBy: { version: "desc" }, take: HISTORY.revisions }),
  ])
  if (!loaded) return null
  const changes: Db[] = revisions.length ? await db.settingChange.findMany({ where: { version: { in: revisions.map((row) => row.version) } } }) : []
  const drafts = new Map(draft.map((row) => [row.key as string, row]))
  // Something unreadable in the draft shows next to its setting.
  const renew = await Promise.resolve().then(() => needRenewal(loaded.values, withDraft(loaded.values, draft), draft, db)).catch(() => [] as string[])
  return {
    version: loaded.version,
    stamp: stampOf(loaded.version, draft),
    /** Secrets that have to be entered again, because their address changes. */
    renew,
    values: SETTINGS.map((entry) => {
      const row = drafts.get(entry.key)
      return { key: entry.key, now: show(entry, loaded.values[entry.key], loaded.unreadable.includes(entry.key)), ...(row ? { draft: showSealed(entry, sealedOf(row)), draftBy: (row.actorName as string | null) ?? null } : {}) }
    }),
    restart: { website: await waitingFor("website", startedWith, db), bot: await waitingFor("bot", (state?.botVersion as number | null) ?? null, db) },
    history: revisions.map((row) => ({
      version: row.version as number,
      kind: row.kind as "env" | "panel",
      by: (row.actorName as string | null) ?? null,
      at: new Date(row.createdAt).toISOString(),
      changes: changes.filter((change) => change.version === row.version).flatMap((change) => {
        const entry = settingOf(change.key)
        return entry ? [{ key: entry.key, before: showSealed(entry, sealedOf(change, "before")), after: showSealed(entry, sealedOf(change, "after")) }] : []
      }),
    })),
  }
}

export type SettingsPage = NonNullable<Awaited<ReturnType<typeof readPage>>>

/** The bot has started with this version, or it hears of the settings for the first time while it is running. */
export const botHas = (version: number, started: boolean, db: Db = teamDb()) => db.settingState.updateMany({ where: { id: ROW, ...(started ? {} : { botVersion: null }) }, data: { botVersion: version } })
