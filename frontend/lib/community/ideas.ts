import type { Prisma } from "@prisma/client"
import { changed, remembered } from "../site-cache"
import { checkPerson } from "./achievement-store"
import { clean, community, CommunityError, isDuplicate, orEmpty, type Db } from "./core"
import { mailIdeaDone } from "./mails"
import { mayWrite } from "./members"
import { IDEA_STATES, type Idea, type IdeaState } from "./idea-words"
import { errand } from "./outbox"
import { POINTS } from "./point-rules"
import { book } from "./points"
import { visibilityFor } from "./word-filter"

type Row = Prisma.IdeaGetPayload<object>

type PublicIdea = Omit<Idea, "voted" | "mine" | "waiting"> & { authorId: string | null }

const show = (row: Row): PublicIdea => ({ id: row.id, title: row.title, body: row.body, status: row.status as IdeaState, reason: row.reason, author: row.authorName, authorId: row.authorId, votes: row.votes, at: row.createdAt.toISOString() })

/** What everybody sees. It stays on the server, because it names the author by ID. */
export const loadIdeas = async (db: Db = community()): Promise<PublicIdea[]> => (await db.idea.findMany({ where: { visibility: "public" }, orderBy: [{ votes: "desc" }, { createdAt: "desc" }], take: 300 })).map(show)
const publicIdeas = remembered("ideas", "all", () => loadIdeas())

/** The public ideas, and for signed-in people their own votes and ideas that still wait for a check. */
export const listIdeas = async (viewerId: string | null, load: () => Promise<PublicIdea[]> = publicIdeas, open: () => Db = community): Promise<Idea[]> => {
  const ideas = await load()
  const [held, votes] = viewerId ? await Promise.all([open().idea.findMany({ where: { visibility: "held", authorId: viewerId }, take: 20 }), open().ideaVote.findMany({ where: { voterId: viewerId } })]) : [[], []]
  const voted = new Set(votes.map((vote: { ideaId: string }) => vote.ideaId))
  const own = ({ authorId, ...idea }: PublicIdea, waiting: boolean): Idea => ({ ...idea, voted: voted.has(idea.id), mine: Boolean(viewerId) && authorId === viewerId, waiting })
  return [...held.map((row: Row) => own(show(row), true)), ...ideas.map((idea) => own(idea, false))]
}

export const suggest = async (author: { id: string; name: unknown }, input: Record<string, unknown>, db: Db = community(), allow: typeof mayWrite = mayWrite) => {
  await allow(author.id, db)
  const title = clean(input.title, 140)
  const body = clean(input.body, 2000)
  if (title.length < 8) throw new CommunityError("title_too_short")
  if (body.length < 10) throw new CommunityError("body_too_short")
  const visibility = await visibilityFor([title, body], db)
  const idea = await db.idea.create({ data: { title, body, authorId: author.id, authorName: clean(author.name, 80) || null, visibility } })
  // Who suggests something wants it.
  await vote(author.id, idea.id, true, db, { quiet: true })
  if (visibility === "public") await errand({ kind: "idea", ideaId: idea.id }, db)
  void orEmpty(checkPerson(author.id, db), null)
  return { id: idea.id as string, waiting: visibility === "held" }
}

/** One vote per person. Without `on` it changes to the other side, as the button on Discord does. */
export const vote = async (voterId: string, ideaId: unknown, on?: boolean, db: Db = community(), { quiet = false } = {}) => {
  const id = clean(ideaId, 64)
  const idea: Row | null = await db.idea.findUnique({ where: { id } })
  if (!idea || (idea.visibility !== "public" && idea.authorId !== voterId)) throw new CommunityError("idea_missing", 404)
  if (idea.status === "done" || idea.status === "declined") throw new CommunityError("idea_closed", 409)
  const had = await db.ideaVote.findFirst({ where: { ideaId: id, voterId } })
  const wanted = on ?? !had
  if (wanted && !had) {
    try {
      await db.ideaVote.create({ data: { ideaId: id, voterId } })
    } catch (error) {
      if (!isDuplicate(error)) throw error
    }
  } else if (!wanted) await db.ideaVote.deleteMany({ where: { ideaId: id, voterId } })
  const votes: number = await db.ideaVote.count({ where: { ideaId: id } })
  await db.idea.update({ where: { id }, data: { votes } })
  changed("ideas")
  if (!quiet && idea.discordMessageId && votes !== idea.votes) await errand({ kind: "idea-votes", ideaId: id }, db)
  if (!quiet) void orEmpty(checkPerson(voterId, db), null)
  return { votes, voted: wanted }
}

/** For the team. A declined idea needs a reason, and a finished one brings a message and points. */
export const decide = async (ideaId: unknown, status: unknown, reason: unknown, db: Db = community()) => {
  if (!IDEA_STATES.includes(status as IdeaState)) throw new CommunityError("invalid_status")
  const words = clean(reason, 600)
  if (status === "declined" && words.length < 10) throw new CommunityError("reason_needed")
  const idea: Row | null = await db.idea.findUnique({ where: { id: clean(ideaId, 64) } })
  if (!idea) throw new CommunityError("idea_missing", 404)
  const finished = status === "done" && !idea.doneAt
  await db.idea.update({ where: { id: idea.id }, data: { status, reason: words || null, ...(finished ? { doneAt: new Date() } : {}) } })
  changed("ideas")
  if (idea.discordMessageId) await errand({ kind: "idea-votes", ideaId: idea.id }, db)
  if (!finished || !idea.authorId) return
  await book(idea.authorId, POINTS.idea, "idea", idea.id, db)
  await errand({ kind: "idea-done", ideaId: idea.id }, db)
  void orEmpty(mailIdeaDone(idea.authorId, { title: idea.title, reason: words }, db), undefined)
  void orEmpty(checkPerson(idea.authorId, db), null)
}

export const deleteIdea = async (actorId: string, ideaId: unknown, db: Db = community()) => {
  const id = clean(ideaId, 64)
  const idea: Row | null = await db.idea.findUnique({ where: { id } })
  if (!idea || idea.authorId !== actorId) throw new CommunityError("not_allowed", 403)
  const others = await db.ideaVote.count({ where: { ideaId: id, voterId: { not: actorId } } })
  // Others want it too: the idea stays, the name goes.
  if (others) {
    await db.idea.update({ where: { id }, data: { authorId: null, authorName: null } })
    changed("ideas")
    return { gone: false }
  }
  await db.ideaVote.deleteMany({ where: { ideaId: id } })
  await db.idea.deleteMany({ where: { id } })
  changed("ideas")
  return { gone: true }
}
