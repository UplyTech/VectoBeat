import { progress, forgetMusic } from "./achievement-store"
import { changed } from "../site-cache"
import { overlaysForBot } from "../translations"
import { clean, community, CommunityError, isDiscordId, orEmpty, type Db } from "./core"
import { closeWeek, dueParties, partyPlayed } from "./events"
import { deletedOnDiscord, fromDiscord } from "./forum"
import { vote } from "./ideas"
import { saveMember } from "./members"
import { errandDone, takeErrands } from "./outbox"

type Payload = Record<string, string>
type Task = Record<string, unknown> | null

/** What the bot needs for an errand. Null means that there is nothing to do any more. */
const details = async (kind: string, payload: Payload, db: Db): Promise<Task> => {
  if (kind === "thread") {
    const thread = await db.forumThread.findUnique({ where: { id: payload.threadId }, include: { category: true, posts: { orderBy: { createdAt: "asc" }, take: 1 } } })
    if (!thread || thread.visibility !== "public" || thread.discordThreadId) return null
    return { title: thread.title, body: thread.posts[0]?.body ?? "", topic: thread.category.title, path: `/forum/${thread.category.slug}/${thread.id}` }
  }
  if (kind === "reply") {
    const post = await db.forumPost.findUnique({ where: { id: payload.postId }, include: { thread: { include: { category: true } } } })
    if (!post || post.visibility !== "public" || !post.thread.discordThreadId || post.discordMessageId) return null
    return { threadId: post.thread.discordThreadId, name: post.authorName, body: post.body, path: `/forum/${post.thread.category.slug}/${post.threadId}` }
  }
  if (kind === "idea" || kind === "idea-votes" || kind === "idea-done") {
    const idea = await db.idea.findUnique({ where: { id: payload.ideaId } })
    if (!idea || idea.visibility === "held" || (kind === "idea" && (idea.discordMessageId || idea.visibility !== "public")) || (kind === "idea-votes" && !idea.discordMessageId) || (kind === "idea-done" && !idea.authorId)) return null
    return { ideaId: idea.id, title: idea.title, body: idea.body, status: idea.status, reason: idea.reason, votes: idea.votes, messageId: idea.discordMessageId, userId: idea.authorId, path: "/ideas" }
  }
  if (kind === "event") {
    const event = await db.communityEvent.findUnique({ where: { id: payload.eventId } })
    return event && !event.cancelled ? { kind: event.kind, title: event.title, body: event.body, startsAt: event.startsAt.toISOString(), url: event.url, path: "/events" } : null
  }
  return payload
}

const poll = async (db: Db) => {
  await orEmpty(closeWeek(new Date(), db), undefined)
  const errands = []
  for (const { id, kind, payload } of await takeErrands(new Date(), db)) {
    const data = await details(kind, payload, db)
    if (data) errands.push({ id, kind, data })
    else await errandDone(id, db)
  }
  return { errands, parties: await dueParties(new Date(), db) }
}

/** The bot has done it. New messages on Discord are remembered, so that they can be changed later. */
const done = async (input: Record<string, unknown>, db: Db) => {
  const id = clean(input.id, 64)
  const row = await db.communityOutbox.findUnique({ where: { id } })
  const messageId = clean(input.messageId, 32)
  if (row && messageId) {
    const payload = row.payload as Payload
    if (row.kind === "thread") await db.forumThread.updateMany({ where: { id: payload.threadId }, data: { discordThreadId: messageId } })
    if (row.kind === "reply") await db.forumPost.updateMany({ where: { id: payload.postId }, data: { discordMessageId: messageId } })
    if (row.kind === "idea") await db.idea.updateMany({ where: { id: payload.ideaId }, data: { discordMessageId: messageId } })
  }
  await errandDone(id, db)
}

/** Buttons on Discord: with my name, without it, not at all; and no more messages about achievements. */
const choose = async (input: Record<string, unknown>, db: Db) => {
  const userId = clean(input.userId, 32)
  if (!isDiscordId(userId)) throw new CommunityError("invalid_person")
  if (input.achievementMessages === false) return void (await saveMember(userId, { achievementMessages: false }, db))
  const replies = input.replies
  if (replies !== "name" && replies !== "anonymous" && replies !== "none") throw new CommunityError("invalid_choice")
  await saveMember(userId, { discordReplies: replies }, db)
  // Taking the consent back also counts for answers that are already there.
  if (replies === "name") return
  await db.forumPost.updateMany({ where: { authorId: userId, source: "discord" }, data: { authorId: null, authorName: null } })
  changed("forum")
}

/** One address for the bot. The key is checked by the route. */
export const fromBot = async (input: Record<string, unknown>, db: Db = community()): Promise<unknown> => {
  const text = (name: string, limit = 64) => clean(input[name], limit)
  switch (input.action) {
    case "poll":
      return poll(db)
    case "done":
      return done(input, db)
    case "reply":
      return fromDiscord({ threadId: text("threadId"), messageId: text("messageId"), userId: text("userId"), name: text("name", 80), text: text("text", 5000) }, db)
    case "reply-deleted":
      return deletedOnDiscord(text("messageId"), db)
    case "choice":
      return choose(input, db)
    case "vote": {
      if (!isDiscordId(input.userId)) throw new CommunityError("invalid_person")
      return vote(input.userId, input.ideaId, undefined, db, { quiet: true })
    }
    case "progress":
      return progress(input, db)
    case "forget-music":
      changed("community")
      return isDiscordId(input.userId) ? forgetMusic(input.userId, db) : undefined
    case "translations":
      return overlaysForBot({ db })
    case "party-played":
      return partyPlayed(text("eventId"), text("guildId"), db)
    default:
      throw new CommunityError("unknown_action", 404)
  }
}
