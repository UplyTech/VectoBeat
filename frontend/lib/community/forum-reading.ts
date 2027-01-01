/** Lists and single threads. */
import type { Prisma } from "@prisma/client"
import { isTeamRole } from "../team/roles"
import { clean, community, type Db } from "./core"
import { TEAM_NAME } from "./starter-words"
import { isQuestion } from "./forum-shared"

export const CLOSED = ["locked", "archived"]
export const PAGE_SIZE = 25

export type ThreadLine = { id: string; slug: string; topic: string; title: string; summary: string | null; status: string; answers: number; at: string; solution?: string }

export type Post = {
  id: string
  author: string | null
  /** Address of the profile, if it is public. */
  handle: string | null
  role: "team" | "helper" | "member"
  /** Roles on our Discord server. */
  badges: string[]
  body: string
  solution: boolean
  fromDiscord: boolean
  waiting: boolean
  mine: boolean
  at: string
}

export type ThreadRow = Prisma.ForumThreadGetPayload<{ include: { category: true } }>
export type PostRow = Prisma.ForumPostGetPayload<object>

const line = (row: ThreadRow): ThreadLine => ({
  id: row.id,
  slug: row.category.slug,
  topic: row.category.title,
  title: row.title,
  summary: row.summary,
  status: row.status,
  // The question itself is the first post.
  answers: Math.max(0, row.replies - 1),
  at: (row.lastReplyAt ?? row.createdAt).toISOString(),
})

export const listThreads = async (filter: { slug?: string; page?: number; limit?: number } = {}, db: Db = community()): Promise<ThreadLine[]> => {
  const take = filter.limit ?? PAGE_SIZE
  const where = { visibility: "public", ...(filter.slug ? { category: { slug: filter.slug } } : {}) }
  const include = { category: true }
  const rows: ThreadRow[] = await db.forumThread.findMany({ where, include, orderBy: [{ lastReplyAt: "desc" }, { createdAt: "desc" }], take, skip: Math.max(0, (filter.page ?? 1) - 1) * take })
  // Pinned threads stand on the first page only.
  const pinned: ThreadRow[] = filter.slug && (filter.page ?? 1) === 1 ? await db.forumThread.findMany({ where: { ...where, status: "pinned" }, include, take: 5 }) : []
  return [...pinned, ...rows.filter((row) => row.status !== "pinned" || !filter.slug)].map(line)
}

/** Solved threads that fit the words, with the answer that helped. */
export const searchSolved = async (query: string, limit = 5, db: Db = community()): Promise<ThreadLine[]> => {
  const words = clean(query, 100).split(/\s+/).filter((word) => word.length > 2).slice(0, 6)
  if (!words.length) return []
  const fits = (word: string) => [{ title: { contains: word } }, { summary: { contains: word } }, { tags: { contains: word } }, { posts: { some: { visibility: "public", body: { contains: word } } } }]
  const rows: Array<ThreadRow & { posts: PostRow[] }> = await db.forumThread.findMany({
    where: { visibility: "public", posts: { some: { isSolution: true, visibility: "public" } }, OR: words.flatMap(fits) },
    include: { category: true, posts: { where: { isSolution: true, visibility: "public" }, take: 1 } },
    take: 40,
  })
  const score = (row: (typeof rows)[number]) => words.filter((word) => `${row.title} ${row.summary ?? ""} ${row.tags ?? ""} ${row.posts[0]?.body ?? ""}`.toLowerCase().includes(word.toLowerCase())).length
  // At least half of the words, otherwise "the" and "how" find everything.
  return rows.filter((row) => score(row) * 2 >= words.length).sort((a, b) => score(b) - score(a)).slice(0, limit).map((row) => ({ ...line(row), solution: row.posts[0]?.body.slice(0, 280) }))
}

/** One thread with its posts: the question, then the best answer, then the others by time. */
export const readThread = async (id: string, viewer: { id: string; helper: boolean } | null, db: Db = community()) => {
  const row: (ThreadRow & { posts: PostRow[] }) | null = await db.forumThread.findUnique({ where: { id }, include: { category: true, posts: { orderBy: { createdAt: "asc" }, take: 500 } } })
  const mine = Boolean(viewer && row?.authorId === viewer.id)
  if (!row || row.visibility === "hidden" || (row.visibility === "held" && !mine && !viewer?.helper)) return null
  const shown = row.posts.filter((post) => post.visibility === "public" || (post.visibility === "held" && (post.authorId === viewer?.id || viewer?.helper)))
  const ids = [...new Set(shown.map((post) => post.authorId).filter((value): value is string => Boolean(value)))]
  const [members, roles, settings, open] = await Promise.all([
    db.communityMember.findMany({ where: { discordId: { in: ids } } }),
    db.userRole.findMany({ where: { discordId: { in: ids } } }),
    db.userProfileSetting.findMany({ where: { discordId: { in: ids } } }),
    db.userPrivacy.findMany({ where: { discordId: { in: ids }, profilePublic: true } }),
  ])
  type Known = { discordId: string }
  const of = <T extends Known>(rows: T[], person: string | null) => rows.find((entry) => entry.discordId === person)
  const posts = shown.map((post): Post => {
    const member = of<Known & { helper: boolean; roles: unknown }>(members, post.authorId)
    const team = post.authorId ? isTeamRole(of<Known & { role: string }>(roles, post.authorId)?.role) : post.role === "team" && post.authorName === TEAM_NAME
    return {
      id: post.id,
      author: post.authorName,
      handle: of(open, post.authorId) ? (of<Known & { handle: string }>(settings, post.authorId)?.handle ?? null) : null,
      role: team ? "team" : member?.helper ? "helper" : "member",
      badges: Array.isArray(member?.roles) ? (member.roles as string[]).slice(0, 3) : [],
      body: post.body,
      solution: post.isSolution,
      fromDiscord: post.source === "discord",
      waiting: post.visibility === "held",
      mine: Boolean(viewer && post.authorId === viewer.id),
      at: post.createdAt.toISOString(),
    }
  })
  // The question is written together with the thread. If it was deleted, the answers stay.
  const question = shown[0] && isQuestion(shown[0], row) ? posts[0] : null
  const answers = question ? posts.slice(1) : posts
  return {
    ...line(row),
    question,
    answers: [...answers.filter((post) => post.solution), ...answers.filter((post) => !post.solution)],
    waiting: row.visibility === "held",
    mine,
    closed: CLOSED.includes(row.status),
    onDiscord: Boolean(row.discordThreadId),
  }
}
