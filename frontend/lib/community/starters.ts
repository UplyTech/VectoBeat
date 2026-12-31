import { changed } from "../site-cache"
import { audited, type TeamActor } from "../team/audit"
import { community, type Db } from "./core"
import { STARTER_IDEAS, STARTER_THREADS, TEAM_NAME } from "./starter-words"

const missing = async (db: Db) => {
  const [threads, ideas]: [Db[], Db[]] = await Promise.all([
    db.forumThread.findMany({ where: { id: { in: STARTER_THREADS.map((entry) => entry.id) } }, select: { id: true } }),
    db.idea.findMany({ where: { id: { in: STARTER_IDEAS.map((entry) => entry.id) } }, select: { id: true } }),
  ])
  const there = new Set([...threads, ...ideas].map((row) => row.id as string))
  return { threads: STARTER_THREADS.filter((entry) => !there.has(entry.id)), ideas: STARTER_IDEAS.filter((entry) => !there.has(entry.id)) }
}

/** How many of our own posts are not online yet. */
export const startersLeft = async (db: Db = community()): Promise<number> => {
  const { threads, ideas } = await missing(db)
  return threads.length + ideas.length
}

export const addStarters = async ({ actor }: { actor: TeamActor }, db: Db = community()): Promise<{ added: number }> => {
  const { threads, ideas } = await missing(db)
  const topics: Db[] = await db.forumCategory.findMany({ where: { slug: { in: threads.map((entry) => entry.topic) } } })
  const fitting = threads.flatMap((entry) => {
    const topic = topics.find((row) => row.slug === entry.topic)
    return topic ? [{ ...entry, categoryId: topic.id as string }] : []
  })
  if (!fitting.length && !ideas.length) return { added: 0 }
  await audited({ actor, area: "forum", action: "add_starters", details: { threads: fitting.length, ideas: ideas.length } }, async () => {
    for (const { id, categoryId, title, body } of fitting) {
      const post = { authorId: null, authorName: TEAM_NAME, role: "team", body: body.de, visibility: "public" }
      await db.forumThread.create({ data: { id, categoryId, title: title.de, authorId: null, authorName: TEAM_NAME, visibility: "public", replies: 1, lastReplyAt: new Date(), posts: { create: post } } })
    }
    for (const { id, title, body } of ideas) await db.idea.create({ data: { id, title: title.de, body: body.de, authorId: null, authorName: TEAM_NAME, visibility: "public" } })
  }, db as never)
  changed("forum")
  changed("ideas")
  return { added: fitting.length + ideas.length }
}
