import { recordForumEvent } from "../db"
import { changed } from "../site-cache"
import { alarm } from "../team/alarm"
import { clean, community, CommunityError, isDuplicate, type Db } from "./core"
import { hide, release } from "./forum"
import { errand } from "./outbox"

export const REPORT_KINDS = ["thread", "post", "idea", "playlist", "comment"] as const
export type ReportKind = (typeof REPORT_KINDS)[number]
export const REPORT_REASONS = ["insult", "advertising", "private_data", "illegal", "other"] as const
/** So many different people have to report a text before it is taken down until somebody has looked. */
const HOLD_AFTER = 3

const TABLES = { thread: "forumThread", post: "forumPost", idea: "idea", playlist: "weeklyPlaylist", comment: "blogComment" } as const
const kindOf = (value: unknown): ReportKind => {
  if (!REPORT_KINDS.includes(value as ReportKind)) throw new CommunityError("invalid_kind")
  return value as ReportKind
}

export const report = async (reporterId: string, input: Record<string, unknown>, db: Db = community()) => {
  const kind = kindOf(input.kind)
  const targetId = clean(input.id, 64)
  const reason = REPORT_REASONS.includes(input.reason as (typeof REPORT_REASONS)[number]) ? String(input.reason) : "other"
  const target = await db[TABLES[kind]].findUnique({ where: { id: targetId } })
  if (!target || target.visibility !== "public") throw new CommunityError("text_missing", 404)
  try {
    await db.communityReport.create({ data: { kind, targetId, reporterId, reason, note: clean(input.note, 500) || null } })
  } catch (error) {
    if (!isDuplicate(error)) throw error
  }
  if (reason === "insult") void alarm("insult", { key: targetId })
  if ((await db.communityReport.count({ where: { kind, targetId, status: "open" } })) >= HOLD_AFTER) {
    await db[TABLES[kind]].update({ where: { id: targetId }, data: { visibility: "held" } })
    changed("forum", "ideas", "community")
  }
}

export type Case = { kind: ReportKind; id: string; title: string; text: string; author: string | null; held: boolean; at: string; path: string | null; reports: Array<{ reason: string; note: string | null }> }

/** Everything that somebody has to look at: held texts and reports, oldest first. */
export const openCases = async (db: Db = community()): Promise<Case[]> => {
  const reports: Array<{ kind: ReportKind; targetId: string; reason: string; note: string | null }> = await db.communityReport.findMany({ where: { status: "open" }, orderBy: { createdAt: "asc" }, take: 200 })
  const cases: Case[] = []
  for (const kind of REPORT_KINDS) {
    const reported = [...new Set(reports.filter((entry) => entry.kind === kind).map((entry) => entry.targetId))]
    const include = kind === "post" ? { thread: { include: { category: true } } } : kind === "thread" ? { category: true, posts: { orderBy: { createdAt: "asc" }, take: 1 } } : undefined
    const rows = await db[TABLES[kind]].findMany({ where: { OR: [{ visibility: "held" }, { id: { in: reported } }], NOT: { visibility: "hidden" } }, ...(include ? { include } : {}), take: 200 })
    for (const row of rows) {
      // The question of a held thread is shown with the thread.
      if (kind === "post" && row.visibility === "held" && row.thread?.visibility === "held") continue
      const category = kind === "post" ? row.thread?.category : row.category
      const threadId = kind === "post" ? row.threadId : row.id
      cases.push({
        kind, id: row.id, author: row.authorName ?? row.author ?? null, held: row.visibility === "held", at: row.createdAt.toISOString(),
        title: kind === "post" ? (row.thread?.title ?? "") : (row.title ?? ""),
        text: kind === "thread" ? (row.posts?.[0]?.body ?? "") : kind === "playlist" ? row.url : row.body,
        path: kind === "idea" ? "/ideas" : kind === "playlist" ? "/events" : kind === "comment" ? `/blog/${row.postIdentifier}` : category ? `/forum/${category.slug}/${threadId}` : null,
        reports: reports.filter((entry) => entry.kind === kind && entry.targetId === row.id).map(({ reason, note }) => ({ reason, note })),
      })
    }
  }
  return cases.sort((a, b) => a.at.localeCompare(b.at))
}

/** Lets a text through or takes it off the page. Whoever wrote it is told why (Art. 17 DSA). */
export const settle = async (actor: { id: string; name: string; role: string }, input: Record<string, unknown>, db: Db = community()) => {
  const kind = kindOf(input.kind)
  const id = clean(input.id, 64)
  const remove = input.remove === true
  const reason = clean(input.reason, 300)
  if (remove && reason.length < 5) throw new CommunityError("reason_needed")
  const row = await db[TABLES[kind]].findUnique({ where: { id } })
  if (!row) throw new CommunityError("text_missing", 404)
  if (kind === "thread" || kind === "post") {
    if (remove) await hide(kind, id, db)
    else if (row.visibility === "held") await release(kind, id, db)
  } else {
    await db[TABLES[kind]].update({ where: { id }, data: { visibility: remove ? "hidden" : "public" } })
    changed("ideas", "community")
    if (kind === "idea" && !remove && !row.discordMessageId) await errand({ kind: "idea", ideaId: id }, db)
  }
  await db.communityReport.updateMany({ where: { kind, targetId: id, status: "open" }, data: { status: remove ? "removed" : "kept", handledBy: actor.id, handledAt: new Date() } })
  if (remove && row.authorId) await errand({ kind: "removed", userId: row.authorId, title: row.title ?? row.body?.slice(0, 80) ?? "", reason }, db)
  await recordForumEvent({ action: remove ? "text_removed" : "text_kept", entityType: kind, entityId: id, actorId: actor.id, actorName: actor.name, actorRole: actor.role, metadata: remove ? { reason } : {} })
}
