/** Answers that were written on Discord, and what waits for a look. */
import { changed } from "../site-cache"
import { clean, community, type Db } from "./core"
import { getMember } from "./members"
import { errand } from "./outbox"
import { takeBack } from "./points"
import { visibilityFor } from "./word-filter"
import { CLOSED, type ThreadRow, type PostRow } from "./forum-reading"
import { recount, nameOf, published, isQuestion } from "./forum-shared"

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
