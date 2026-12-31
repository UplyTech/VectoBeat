import crypto from "crypto"
import { changed } from "../site-cache"
import type { Db } from "./core"
import { recount } from "./forum"

/** Everything the community pages keep about a person, for the data export. */
export const exportCommunity = async (discordId: string, db: Db) => {
  const own = { where: { discordId } }
  const written = { where: { authorId: discordId } }
  const [decisions, design, threads, posts, ideas, votes, achievements, points, proDays, friends, review, playlists, weeklyVotes, parties, month, reports, translations, tester, translator] = await Promise.all([
    db.communityMember.findUnique({ ...own, omit: { mailToken: true } }),
    db.profileDesign.findUnique(own),
    db.forumThread.findMany({ ...written, select: { id: true, title: true, status: true, visibility: true, createdAt: true } }),
    db.forumPost.findMany({ ...written, select: { id: true, threadId: true, body: true, isSolution: true, visibility: true, source: true, createdAt: true } }),
    db.idea.findMany({ ...written, select: { id: true, title: true, body: true, status: true, visibility: true, createdAt: true } }),
    db.ideaVote.findMany({ where: { voterId: discordId } }),
    db.achievementUnlock.findMany({ where: { subject: "person", subjectId: discordId } }),
    db.pointBooking.findMany(own),
    db.proDay.findMany(own),
    db.friendship.findMany({ where: { OR: [{ personA: discordId }, { personB: discordId }] } }),
    db.review.findUnique(own),
    db.weeklyPlaylist.findMany(written),
    db.weeklyVote.findMany({ where: { voterId: discordId } }),
    db.partyServer.findMany({ where: { joinedBy: discordId } }),
    db.monthCandidate.findMany({ where: { agreedBy: discordId } }),
    db.communityReport.findMany({ where: { reporterId: discordId }, select: { kind: true, targetId: true, reason: true, note: true, status: true, createdAt: true } }),
    db.translationSuggestion.findMany({ ...written, select: { language: true, source: true, text: true, status: true, reason: true, authorName: true, createdAt: true } }),
    db.tester.findUnique(own),
    db.translator.findMany({ ...own, omit: { decidedBy: true } }),
  ])
  return { decisions, design, threads, posts, ideas, votes, achievements, points, proDays, friends, review, playlists, weeklyVotes, parties, serverOfTheMonth: month, reports, translations, tester, translator }
}

/** Part of the account deletion. Texts that others answered or voted for stay without name and ID. */
export const forgetCommunity = async (discordId: string, tx: Db, nameless: string) => {
  const count = async (work: Promise<{ count?: number } | null | undefined>) => (await work)?.count ?? 0
  const own = { where: { discordId } }
  const nobody = { authorId: null, authorName: null }
  const deleted: Record<string, number> = {}

  const touched = new Set<string>((await tx.forumPost.findMany({ where: { authorId: discordId } })).map((post: { threadId: string }) => post.threadId))
  deleted.forumPost = await count(tx.forumPost.deleteMany({ where: { authorId: discordId } }))
  const threads: Array<{ id: string }> = await tx.forumThread.findMany({ where: { authorId: discordId } })
  deleted.forumThread = await count(tx.forumThread.updateMany({ where: { authorId: discordId }, data: { authorId: null, authorName: nameless } }))
  for (const { id } of threads) if (!(await tx.forumPost.count({ where: { threadId: id } }))) await tx.forumThread.deleteMany({ where: { id } })
  for (const id of touched) if (id) await recount(id, tx)

  const votes: Array<{ ideaId: string }> = await tx.ideaVote.findMany({ where: { voterId: discordId } })
  deleted.ideaVote = await count(tx.ideaVote.deleteMany({ where: { voterId: discordId } }))
  for (const { ideaId } of votes) await tx.idea.updateMany({ where: { id: ideaId }, data: { votes: await tx.ideaVote.count({ where: { ideaId } }) } })
  await tx.idea.deleteMany({ where: { authorId: discordId, votes: 0 } })
  deleted.idea = await count(tx.idea.updateMany({ where: { authorId: discordId }, data: nobody }))

  const weekly: Array<{ playlistId: string }> = await tx.weeklyVote.findMany({ where: { voterId: discordId } })
  deleted.weeklyVote = await count(tx.weeklyVote.deleteMany({ where: { voterId: discordId } }))
  for (const { playlistId } of weekly) await tx.weeklyPlaylist.updateMany({ where: { id: playlistId }, data: { votes: await tx.weeklyVote.count({ where: { playlistId } }) } })
  deleted.weeklyPlaylist = await count(tx.weeklyPlaylist.updateMany({ where: { authorId: discordId }, data: nobody }))

  deleted.communityMember = await count(tx.communityMember.deleteMany(own))
  deleted.profileDesign = await count(tx.profileDesign.deleteMany(own))
  deleted.review = await count(tx.review.deleteMany(own))
  deleted.pointBooking = await count(tx.pointBooking.deleteMany(own))
  deleted.achievementUnlock = await count(tx.achievementUnlock.deleteMany({ where: { subject: "person", subjectId: discordId } }))
  deleted.friendship = await count(tx.friendship.deleteMany({ where: { OR: [{ personA: discordId }, { personB: discordId }] } }))
  deleted.monthCandidate = await count(tx.monthCandidate.deleteMany({ where: { agreedBy: discordId } }))
  deleted.tester = await count(tx.tester.deleteMany(own))
  deleted.translator = await count(tx.translator.deleteMany(own))
  await tx.proDay.updateMany({ ...own, data: { discordId: null } })
  await tx.supportAccess.updateMany({ where: { decidedBy: discordId }, data: { decidedBy: null } })
  await tx.alwaysOnRequest.updateMany({ where: { askedBy: discordId }, data: { askedBy: null, reason: "" } })
  await tx.partyServer.updateMany({ where: { joinedBy: discordId }, data: { joinedBy: null } })
  // A report still has to be looked at. It only loses who sent it.
  for (const { id } of await tx.communityReport.findMany({ where: { reporterId: discordId } })) await tx.communityReport.updateMany({ where: { id }, data: { reporterId: crypto.randomBytes(16).toString("hex") } })
  changed("forum", "ideas", "reviews", "community")
  return deleted
}
