import { createHash } from "node:crypto"
import { TeamError } from "../team/errors"
import type { TeamActor } from "../team/audit"
import { teamDb, type Db } from "../team/tickets"
import { fromEnv, problemOf, secretsToRenew, settingOf, SETTINGS, tailOf, type Setting } from "./catalog"
import type { Env } from "./index"
import { seal, unseal, type Sealed } from "./seal"

/** Settings in the database: values, the draft everybody of the team shares, and the history. */
const ROW = 1
export const HISTORY = { revisions: 50, days: 90 } as const
type Values = Record<string, string>
type Tx = Db

const sealedOf = (row: Db | null | undefined, prefix = ""): Partial<Sealed> | null => {
  const name = (part: string) => (prefix ? `${prefix}${part[0].toUpperCase()}${part.slice(1)}` : part)
  return row?.[name("payload")] ? { payload: row[name("payload")], iv: row[name("iv")], tag: row[name("tag")] } : null
}
const columns = (prefix: "before" | "after", sealed: Partial<Sealed> | null) => ({ [`${prefix}Payload`]: sealed?.payload ?? null, [`${prefix}Iv`]: sealed?.iv ?? null, [`${prefix}Tag`]: sealed?.tag ?? null })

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

const readDraft = async (db: Db) => ((await db.settingDraft.findMany({ orderBy: { key: "asc" } })) as Db[]).filter((row) => settingOf(row.key))
/** Changes with every change of the draft or of the values, so that nobody applies what they have not seen. */
const stampOf = (version: number, draft: Db[]) => createHash("sha256").update([version, ...draft.map((row) => `${row.key} ${row.iv ?? "-"}`)].join("\n")).digest("hex").slice(0, 32)

const withDraft = (values: Values, draft: Db[]): Values => {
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
const needRenewal = async (now: Values, next: Values, draft: Db[], db: Db): Promise<string[]> => {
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

// ------------------------------------------------------------------ history
/** Old values go, also the encrypted ones. */
export const tidyHistory = async (db: Db = teamDb(), now = new Date()): Promise<number> => {
  const kept: Db[] = await db.settingRevision.findMany({ where: { createdAt: { gte: new Date(now.getTime() - HISTORY.days * 86_400_000) } }, orderBy: { version: "desc" }, take: HISTORY.revisions })
  const state: Db | null = await db.settingState.findUnique({ where: { id: ROW } })
  const oldest = kept.length ? (kept[kept.length - 1].version as number) : (state?.version ?? 0) + 1
  await db.settingChange.deleteMany({ where: { version: { lt: oldest } } })
  return ((await db.settingRevision.deleteMany({ where: { version: { lt: oldest } } })) as { count: number }).count
}

/** Puts the values from before a revision into the draft. They count after applying, like every other change. */
export const undoRevision = async (actor: TeamActor, version: unknown, db: Db = teamDb(), now = new Date()): Promise<string[]> => {
  const revision: Db | null = Number.isInteger(version) ? await db.settingRevision.findUnique({ where: { version } }) : null
  if (!revision || revision.kind !== "panel") throw new TeamError(404, "not_found")
  const [changes, loaded]: [Db[], Loaded | null] = await Promise.all([db.settingChange.findMany({ where: { version } }), loadValues(db)])
  const back = changes.flatMap((change) => {
    const entry = settingOf(change.key)
    const sealed = sealedOf(change, "before")
    const value = sealed ? unseal(change.key, sealed) : null
    if (sealed && value === null) throw new TeamError(409, "draft_unreadable", { key: change.key })
    return !entry || (loaded?.values[change.key] ?? null) === value ? [] : [{ key: change.key as string, sealed }]
  })
  if (!back.length) throw new TeamError(409, "nothing_to_undo")
  await db.$transaction(async (tx: Tx) => {
    for (const { key, sealed } of back) {
      const data = { payload: null, iv: null, tag: null, ...sealed, before: version as number, actorId: actor.discordId, actorName: actor.name?.slice(0, 100) || null, updatedAt: now }
      await tx.settingDraft.upsert({ where: { key }, update: data, create: { key, ...data } })
    }
  })
  return back.map(({ key }) => key)
}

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

export const draftKeys = async (db: Db = teamDb()) => (await readDraft(db)).map((row) => row.key as string)

/** The bot has started with this version, or it hears of the settings for the first time while it is running. */
export const botHas = (version: number, started: boolean, db: Db = teamDb()) => db.settingState.updateMany({ where: { id: ROW, ...(started ? {} : { botVersion: null }) }, data: { botVersion: version } })
