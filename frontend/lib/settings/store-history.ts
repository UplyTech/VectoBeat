/** Earlier values. */
import { TeamError } from "../team/errors"
import type { TeamActor } from "../team/audit"
import { teamDb, type Db } from "../team/tickets"
import { settingOf } from "./catalog"
import { unseal } from "./seal"
import { ROW, loadValues, sealedOf, type Loaded, type Tx } from "./store-rows"

export const HISTORY = { revisions: 50, days: 90 } as const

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
