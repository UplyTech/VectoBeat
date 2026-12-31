import type { Prisma } from "@prisma/client"
import { recordForumEvent } from "../db"
import { isTeamRole } from "../team/roles"
import { changed } from "../site-cache"
import { checkPerson } from "./achievement-store"
import { clean, community, CommunityError, orEmpty, type Db } from "./core"
import { mailReply } from "./mails"
import { getMember, mayWrite, rightsOf, type Rights } from "./members"
import { errand } from "./outbox"
import { TEAM_NAME } from "./starter-words"
import { POINTS } from "./point-rules"
import { book, takeBack } from "./points"
import { visibilityFor } from "./word-filter"

const CLOSED = ["locked", "archived"]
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

type ThreadRow = Prisma.ForumThreadGetPayload<{ include: { category: true } }>
type PostRow = Prisma.ForumPostGetPayload<object>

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

const isQuestion = (post: Pick<PostRow, "createdAt">, thread: Pick<ThreadRow, "createdAt">) => post.createdAt.getTime() - thread.createdAt.getTime() < 10_000

/** `replies` counts the question too, also when it is gone. */
export const recount = async (threadId: string, db: Db) => {
  const [thread, posts] = await Promise.all([db.forumThread.findUnique({ where: { id: threadId } }), db.forumPost.findMany({ where: { threadId, visibility: "public" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } })])
  if (thread) await db.forumThread.update({ where: { id: threadId }, data: { replies: posts.length + (posts[0] && isQuestion(posts[0], thread) ? 0 : 1) } })
  changed("forum")
}

const nameOf = (value: unknown) => clean(value, 80) || null

export const createThread = async (author: { id: string; name: unknown }, input: Record<string, unknown>, db: Db = community(), allow: typeof mayWrite = mayWrite) => {
  await allow(author.id, db)
  const title = clean(input.title, 160)
  const body = clean(input.body, 5000)
  if (title.length < 8) throw new CommunityError("title_too_short")
  if (body.length < 10) throw new CommunityError("body_too_short")
  const category = await db.forumCategory.findUnique({ where: { slug: clean(input.category, 80) } })
  if (!category) throw new CommunityError("topic_missing", 404)
  const visibility = await visibilityFor([title, body], db)
  const name = nameOf(author.name)
  const thread = await db.forumThread.create({
    data: { categoryId: category.id, title, authorId: author.id, authorName: name, visibility, replies: 1, lastReplyAt: new Date(), posts: { create: { authorId: author.id, authorName: name, body, visibility } } },
  })
  changed("forum")
  if (visibility === "public") await errand({ kind: "thread", threadId: thread.id }, db)
  void recordForumEvent({ action: "thread_created", entityType: "thread", entityId: thread.id, actorId: author.id, actorName: name, categorySlug: category.slug, threadId: thread.id })
  void orEmpty(checkPerson(author.id, db), null)
  return { id: thread.id as string, slug: category.slug as string, waiting: visibility === "held" }
}

/** Tells the person who asked, by mail if they wanted that. */
const announceReply = async (thread: ThreadRow, post: { id: string; authorId: string | null; authorName: string | null; body: string }, db: Db) => {
  if (thread.authorId && thread.authorId !== post.authorId) await mailReply(thread.authorId, { title: thread.title, path: `/forum/${thread.category.slug}/${thread.id}`, name: post.authorName, body: post.body }, db)
}

export const createPost = async (author: { id: string; name: unknown }, input: Record<string, unknown>, db: Db = community(), allow: typeof mayWrite = mayWrite) => {
  const rights = await allow(author.id, db)
  const body = clean(input.body, 5000)
  if (body.length < 2) throw new CommunityError("body_too_short")
  const thread: ThreadRow | null = await db.forumThread.findUnique({ where: { id: clean(input.threadId, 64) }, include: { category: true } })
  if (!thread || thread.visibility !== "public") throw new CommunityError("thread_missing", 404)
  // The team may still answer in a closed thread, for example to say why it was closed.
  if (CLOSED.includes(thread.status) && !rights.staff) throw new CommunityError("thread_closed", 409)
  const visibility = rights.staff ? "public" : await visibilityFor([body], db)
  const name = nameOf(author.name)
  const post = await db.forumPost.create({ data: { threadId: thread.id, authorId: author.id, authorName: name, body, visibility, role: rights.staff ? rights.role : "member" } })
  if (visibility === "public") await published(thread, post, db)
  void recordForumEvent({ action: "post_created", entityType: "post", entityId: post.id, actorId: author.id, actorName: name, actorRole: rights.role, categorySlug: thread.category.slug, threadId: thread.id })
  return { id: post.id as string, waiting: visibility === "held" }
}

/** Everything that happens once an answer can be seen. */
const published = async (thread: ThreadRow, post: PostRow, db: Db) => {
  await recount(thread.id, db)
  await db.forumThread.update({ where: { id: thread.id }, data: { lastReplyAt: new Date() } })
  changed("forum")
  if (thread.discordThreadId && post.source !== "discord") await errand({ kind: "reply", postId: post.id }, db)
  void orEmpty(announceReply(thread, post, db), undefined)
  if (post.authorId) void orEmpty(checkPerson(post.authorId, db), null)
}

/** Marks the answer that helped, or takes the mark away. Only who asked, helpers and the team may. */
export const markSolution = async (actorId: string, input: { threadId?: unknown; postId?: unknown }, db: Db = community(), read: (_id: string, _db: Db) => Promise<Pick<Rights, "helper">> = rightsOf) => {
  const thread = await db.forumThread.findUnique({ where: { id: clean(input.threadId, 64) } })
  if (!thread || thread.visibility !== "public") throw new CommunityError("thread_missing", 404)
  if (thread.authorId !== actorId && !(await read(actorId, db)).helper) throw new CommunityError("not_allowed", 403)
  const postId = clean(input.postId, 64)
  const post = postId ? await db.forumPost.findUnique({ where: { id: postId } }) : null
  if (postId && (!post || post.threadId !== thread.id || post.visibility !== "public")) throw new CommunityError("post_missing", 404)
  await db.forumPost.updateMany({ where: { threadId: thread.id, isSolution: true }, data: { isSolution: false } })
  await takeBack("solution", thread.id, db)
  if (post) {
    await db.forumPost.update({ where: { id: post.id }, data: { isSolution: true } })
    // Nobody earns points with an answer to the own question.
    if (post.authorId && post.authorId !== thread.authorId) {
      await book(post.authorId, POINTS.solution, "solution", thread.id, db)
      void orEmpty(checkPerson(post.authorId, db), null)
    }
  }
  if (["open", "resolved"].includes(thread.status)) await db.forumThread.update({ where: { id: thread.id }, data: { status: post ? "resolved" : "open" } })
  changed("forum")
}

/** Deletes an own post. If others have answered a question, the thread stays without it and without a name. */
export const deletePost = async (actorId: string, postId: unknown, db: Db = community(), read: (_id: string, _db: Db) => Promise<Pick<Rights, "staff">> = rightsOf) => {
  const post: PostRow | null = await db.forumPost.findUnique({ where: { id: clean(postId, 64) } })
  if (!post) throw new CommunityError("post_missing", 404)
  if (post.authorId !== actorId && !(await read(actorId, db)).staff) throw new CommunityError("not_allowed", 403)
  const all: PostRow[] = await db.forumPost.findMany({ where: { threadId: post.threadId }, orderBy: { createdAt: "asc" } })
  const thread = await db.forumThread.findUnique({ where: { id: post.threadId } })
  if (thread?.discordThreadId && post.discordMessageId && post.source !== "discord") await errand({ kind: "delete", threadId: thread.discordThreadId, messageId: post.discordMessageId }, db)
  const question = Boolean(thread && isQuestion(post, thread))
  if (!question || all.length > 1) {
    await db.forumPost.deleteMany({ where: { id: post.id } })
    if (question) await db.forumThread.update({ where: { id: post.threadId }, data: { authorId: null, authorName: null } })
    if (post.isSolution) {
      await takeBack("solution", post.threadId, db)
      if (thread?.status === "resolved") await db.forumThread.update({ where: { id: post.threadId }, data: { status: "open" } })
    }
    await recount(post.threadId, db)
    return { threadGone: false }
  }
  await db.forumPost.deleteMany({ where: { threadId: post.threadId } })
  await db.forumThread.deleteMany({ where: { id: post.threadId } })
  changed("forum")
  if (thread?.discordThreadId) await errand({ kind: "delete", threadId: thread.discordThreadId, messageId: "" }, db)
  return { threadGone: true }
}

export const setThreadStatus = async (threadId: unknown, status: unknown, db: Db = community()) => {
  if (!["open", "pinned", "archived", "locked", "resolved"].includes(String(status))) throw new CommunityError("invalid_status")
  const { count } = await db.forumThread.updateMany({ where: { id: clean(threadId, 64) }, data: { status } })
  if (!count) throw new CommunityError("thread_missing", 404)
  changed("forum")
}

// ---------------------------------------------------------------- Discord
export type DiscordReply = { threadId: string; messageId: string; userId: string; name: string; text: string }

/** An answer from the Discord thread. The name only comes along if the person has agreed to that. */
export const fromDiscord = async (reply: DiscordReply, db: Db = community()) => {
  const body = clean(reply.text, 5000)
  const thread: ThreadRow | null = await db.forumThread.findUnique({ where: { discordThreadId: clean(reply.threadId, 32) }, include: { category: true } })
  if (!thread) return { state: "unknown" }
  const { discordReplies } = await getMember(reply.userId, db)
  if (body.length < 2 || thread.visibility !== "public" || CLOSED.includes(thread.status) || discordReplies === "none") return { state: "ignored" }
  const visibility = await visibilityFor([body], db)
  const known = await db.forumPost.findUnique({ where: { discordMessageId: reply.messageId } })
  if (known) {
    await db.forumPost.update({ where: { id: known.id }, data: { body, visibility: known.visibility === "hidden" ? "hidden" : visibility } })
    await recount(thread.id, db)
    return { state: "changed" }
  }
  const named = discordReplies === "name"
  const post = await db.forumPost.create({
    data: { threadId: thread.id, body, visibility, source: "discord", discordMessageId: reply.messageId, authorId: named ? reply.userId : null, authorName: named ? nameOf(reply.name) : null },
  })
  // Without a name the author is not told apart, so nobody can be left out of the mail by ID here.
  if (visibility === "public" && reply.userId !== thread.authorId) await published(thread, post, db)
  else if (visibility === "public") await recount(thread.id, db)
  return { state: visibility === "public" ? "taken" : "held" }
}

export const deletedOnDiscord = async (messageId: string, db: Db = community()) => {
  const post = await db.forumPost.findUnique({ where: { discordMessageId: clean(messageId, 32) } })
  if (!post || post.source !== "discord") return
  await db.forumPost.deleteMany({ where: { id: post.id } })
  if (post.isSolution) await takeBack("solution", post.threadId, db)
  await recount(post.threadId, db)
}

/** Releases the held question or answer. */
export const release = async (kind: "thread" | "post", id: string, db: Db = community()) => {
  if (kind === "thread") {
    await db.forumThread.update({ where: { id }, data: { visibility: "public" } })
    await db.forumPost.updateMany({ where: { threadId: id, visibility: "held" }, data: { visibility: "public" } })
    const thread = await db.forumThread.findUnique({ where: { id } })
    if (!thread.discordThreadId) await errand({ kind: "thread", threadId: id }, db)
    return recount(id, db)
  }
  const post: PostRow = await db.forumPost.update({ where: { id }, data: { visibility: "public" } })
  const thread: ThreadRow | null = await db.forumThread.findUnique({ where: { id: post.threadId }, include: { category: true } })
  if (thread) await published(thread, post, db)
}

export const hide = async (kind: "thread" | "post", id: string, db: Db = community()): Promise<void> => {
  if (kind === "thread") {
    const thread = await db.forumThread.update({ where: { id }, data: { visibility: "hidden" } })
    changed("forum")
    if (thread.discordThreadId) await errand({ kind: "delete", threadId: thread.discordThreadId, messageId: "" }, db)
    return
  }
  const post: PostRow = await db.forumPost.findUnique({ where: { id } })
  const thread: ThreadRow | null = await db.forumThread.findUnique({ where: { id: post.threadId } })
  // Without its question a thread makes no sense.
  if (thread && isQuestion(post, thread)) return hide("thread", thread.id, db)
  await db.forumPost.update({ where: { id }, data: { visibility: "hidden", isSolution: false } })
  if (post.isSolution) await takeBack("solution", post.threadId, db)
  if (thread?.discordThreadId && post.discordMessageId) await errand({ kind: "delete", threadId: thread.discordThreadId, messageId: post.discordMessageId }, db)
  await recount(post.threadId, db)
}
