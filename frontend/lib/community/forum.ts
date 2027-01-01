import { recordForumEvent } from "../db"
import { changed } from "../site-cache"
import { checkPerson } from "./achievement-store"
import { clean, community, CommunityError, orEmpty, type Db } from "./core"
import { mayWrite, rightsOf, type Rights } from "./members"
import { errand } from "./outbox"
import { POINTS } from "./point-rules"
import { book, takeBack } from "./points"
import { visibilityFor } from "./word-filter"
import { nameOf, published, isQuestion, recount } from "./forum-shared"
import { CLOSED, type ThreadRow, type PostRow } from "./forum-reading"

export { PAGE_SIZE, listThreads, searchSolved, readThread } from "./forum-reading"
export type { ThreadLine, Post } from "./forum-reading"
export { fromDiscord, deletedOnDiscord, release, hide } from "./forum-discord"
export type { DiscordReply } from "./forum-discord"
export { recount } from "./forum-shared"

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
