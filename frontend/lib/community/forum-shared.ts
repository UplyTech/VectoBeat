/** What several files here share. */
import { changed } from "../site-cache"
import { checkPerson } from "./achievement-store"
import { clean, orEmpty, type Db } from "./core"
import { mailReply } from "./mails"
import { errand } from "./outbox"
import type { PostRow, ThreadRow } from "./forum-reading"

export const isQuestion = (post: Pick<PostRow, "createdAt">, thread: Pick<ThreadRow, "createdAt">) => post.createdAt.getTime() - thread.createdAt.getTime() < 10_000

/** `replies` counts the question too, also when it is gone. */
export const recount = async (threadId: string, db: Db) => {
  const [thread, posts] = await Promise.all([db.forumThread.findUnique({ where: { id: threadId } }), db.forumPost.findMany({ where: { threadId, visibility: "public" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } })])
  if (thread) await db.forumThread.update({ where: { id: threadId }, data: { replies: posts.length + (posts[0] && isQuestion(posts[0], thread) ? 0 : 1) } })
  changed("forum")
}

export const nameOf = (value: unknown) => clean(value, 80) || null

/** Tells the person who asked, by mail if they wanted that. */
const announceReply = async (thread: ThreadRow, post: { id: string; authorId: string | null; authorName: string | null; body: string }, db: Db) => {
  if (thread.authorId && thread.authorId !== post.authorId) await mailReply(thread.authorId, { title: thread.title, path: `/forum/${thread.category.slug}/${thread.id}`, name: post.authorName, body: post.body }, db)
}

/** Everything that happens once an answer can be seen. */
export const published = async (thread: ThreadRow, post: PostRow, db: Db) => {
  await recount(thread.id, db)
  await db.forumThread.update({ where: { id: thread.id }, data: { lastReplyAt: new Date() } })
  changed("forum")
  if (thread.discordThreadId && post.source !== "discord") await errand({ kind: "reply", postId: post.id }, db)
  void orEmpty(announceReply(thread, post, db), undefined)
  if (post.authorId) void orEmpty(checkPerson(post.authorId, db), null)
}
