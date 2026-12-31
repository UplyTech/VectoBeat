import { community, type Db } from "./core"

/** What the bot does on Discord for the website. */
export type Errand =
  | { kind: "thread"; threadId: string }
  | { kind: "reply"; postId: string }
  | { kind: "idea"; ideaId: string }
  | { kind: "idea-votes"; ideaId: string }
  | { kind: "idea-done"; ideaId: string }
  | { kind: "event"; eventId: string }
  | { kind: "article"; slug: string }
  | { kind: "role"; userId: string; role: string; on: boolean }
  | { kind: "removed"; userId: string; title: string; reason: string }
  | { kind: "delete"; threadId: string; messageId: string }
  | { kind: "translations" }
  | { kind: "translator"; userId: string; language: string; on: boolean; message: string; path: string }
  | { kind: "support-answer"; entryId: string }
  | { kind: "support-note"; note: "access" | "always-on" | "always-off"; userId: string; server: string; path: string }

const TRIES = 6
const BATCH = 10

export const errand = async ({ kind, ...payload }: Errand, db: Db = community()) => void (await db.communityOutbox.create({ data: { kind, payload } }))

/** The next errands. Each is locked for five minutes, so that a crashed bot gets it again. */
export const takeErrands = async (now = new Date(), db: Db = community()): Promise<Array<{ id: string; kind: Errand["kind"]; payload: Record<string, string> }>> => {
  await db.communityOutbox.deleteMany({ where: { tries: { gte: TRIES } } })
  const rows = await db.communityOutbox.findMany({ where: { nextAt: { lte: now } }, orderBy: { createdAt: "asc" }, take: BATCH })
  const mine = []
  for (const row of rows) {
    const next = new Date(now.getTime() + 5 * 60_000 * (row.tries + 1))
    const { count } = await db.communityOutbox.updateMany({ where: { id: row.id, nextAt: row.nextAt }, data: { nextAt: next, tries: { increment: 1 } } })
    if (count) mine.push({ id: row.id, kind: row.kind, payload: row.payload })
  }
  return mine
}

export const errandDone = async (id: string, db: Db = community()) => void (await db.communityOutbox.deleteMany({ where: { id } }))
