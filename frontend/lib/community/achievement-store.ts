import { callGuildAction } from "../bot-status"
import { changed } from "../site-cache"
import { fillStep, findAchievement, metalOf, reached, taskOf, type PersonCounts, type ServerCounts } from "./achievements"
import { clean, community, isDiscordId, orEmpty, type Db } from "./core"
import { errand } from "./outbox"
import { LEVEL_POINTS } from "./point-rules"
import { book } from "./points"

export type Unlock = { id: string; level: number; at: string }
type Row = { achievement: string; level: number; updatedAt: Date }

export const unlocksOf = async (subject: "person" | "server", subjectId: string, db: Db = community()): Promise<Unlock[]> =>
  (await db.achievementUnlock.findMany({ where: { subject, subjectId } })).map((row: Row) => ({ id: row.achievement, level: row.level, at: row.updatedAt?.toISOString() ?? "" }))

/** Stores what is new and returns it. A level is never lost again, also when a number goes down. */
export const unlock = async (subject: "person" | "server", subjectId: string, counts: Partial<Record<string, number>>, db: Db = community()) => {
  const known = new Map((await unlocksOf(subject, subjectId, db)).map((entry) => [entry.id, entry.level]))
  const fresh = reached(subject, counts).filter((entry) => entry.level > (known.get(entry.id) ?? 0))
  for (const { id, level } of fresh) {
    await db.achievementUnlock.upsert({
      where: { subject_subjectId_achievement: { subject, subjectId, achievement: id } },
      update: { level },
      create: { subject, subjectId, achievement: id, level },
    })
    if (subject !== "person") continue
    const entry = findAchievement(id)
    for (let step = (known.get(id) ?? 0) + 1; step <= level; step += 1) {
      await book(subjectId, entry?.steps.length === 1 ? LEVEL_POINTS[2] : LEVEL_POINTS[step - 1], "achievement", `${id}:${step}`, db)
    }
    const role = entry?.reward?.role
    if (role && level >= role[1] && (known.get(id) ?? 0) < role[1]) await errand({ kind: "role", userId: subjectId, role: role[0], on: true }, db)
  }
  if (subject === "person" && fresh.length) changed("profiles")
  return fresh
}

const berlinHour = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "numeric", hourCycle: "h23" })
const MONTH_MS = 30 * 86_400_000

/** What the website itself knows about a person: forum, ideas, friends, profile. */
export const siteCounts = async (discordId: string, db: Db = community()): Promise<Partial<PersonCounts>> => {
  const [posts, threads, ideas, ideaVotes, friends, design, won] = await Promise.all([
    db.forumPost.findMany({ where: { authorId: discordId, visibility: "public" }, include: { thread: { select: { authorId: true, createdAt: true } } } }),
    db.forumThread.count({ where: { authorId: discordId, visibility: "public" } }),
    db.idea.findMany({ where: { authorId: discordId, visibility: "public" }, orderBy: { createdAt: "asc" } }),
    db.ideaVote.count({ where: { voterId: discordId } }),
    db.friendship.count({ where: { OR: [{ personA: discordId }, { personB: discordId }], acceptedAt: { not: null } } }),
    db.profileDesign.findUnique({ where: { discordId } }),
    db.pointBooking.count({ where: { discordId, reason: "playlist" } }),
  ])
  type Answer = { isSolution: boolean; createdAt: Date; thread?: { authorId: string | null; createdAt: Date } | null }
  const answers = (posts as Answer[]).filter((post) => post.thread && post.thread.authorId !== discordId)
  const solved = answers.filter((post) => post.isSolution)
  const declined = (ideas as Array<{ status: string }>).findIndex((idea) => idea.status === "declined")
  return {
    answers: answers.length,
    solutions: solved.length,
    threads,
    ideasDone: ideas.filter((idea: { status: string }) => idea.status === "done").length,
    ideaVotes,
    friends,
    shelf: Array.isArray(design?.shelf) ? design.shelf.length : 0,
    playlistWins: won,
    nightAnswers: answers.filter((post) => [3, 4].includes(Number(berlinHour.format(post.createdAt)))).length,
    lateAnswers: solved.filter((post) => post.createdAt.getTime() - post.thread!.createdAt.getTime() > MONTH_MS).length,
    secondTry: declined >= 0 && ideas.slice(declined + 1).some((idea: { status: string }) => idea.status === "done") ? 1 : 0,
  }
}

export const checkPerson = async (discordId: string, db: Db = community()) => unlock("person", discordId, await siteCounts(discordId, db), db)

/** Songs of a person, straight from the bot. It only counts them for people who have switched that on. */
export const musicCounts = async (discordId: string, call: typeof callGuildAction = callGuildAction): Promise<{ on: boolean; counts: Partial<PersonCounts> } | null> => {
  const { status, body } = await call("0", "me-stats", { actorId: discordId })
  const own = body.result as { on?: boolean; songs?: number; favorites?: number; servers?: unknown[] } | undefined
  if (status !== 200 || !own) return null
  return { on: own.on === true, counts: own.on ? { songs: own.songs ?? 0, favorites: own.favorites ?? 0, servers: own.servers?.length ?? 0 } : {} }
}

const MUSIC = ["songs", "favorites", "servers"]

/** The statistics were switched off: what was won with them goes too, and so do its points. */
export const forgetMusic = async (discordId: string, db: Db = community()) => {
  await db.achievementUnlock.deleteMany({ where: { subject: "person", subjectId: discordId, achievement: { in: MUSIC } } })
  for (const id of MUSIC) await db.pointBooking.deleteMany({ where: { discordId, reason: "achievement", ref: { startsWith: `${id}:` } } })
  changed("profiles")
}

const SERVER_NUMBERS = ["songs", "hours", "evenings", "artists", "nightSongs", "repeats", "newYear"] as const
const number = (value: unknown) => (Number.isFinite(value) ? Math.max(0, Math.trunc(value as number)) : 0)

export const serverCounts = async (guildId: string, db: Db = community()): Promise<Partial<ServerCounts>> => {
  const [row, parties, month] = await Promise.all([
    db.serverProgress.findUnique({ where: { guildId } }),
    db.partyServer.count({ where: { guildId, playedAt: { not: null } } }),
    db.monthCandidate.count({ where: { guildId, month: { not: null } } }),
  ])
  return { ...(row?.counts ?? {}), parties, serverOfMonth: month }
}

type News = { subject: "person" | "server"; userId?: string; id: string; title: { en: string; de?: string }; how: { en: string; de?: string }; metal: string | null }
const words = (id: string, level: number): Omit<News, "subject" | "userId"> => {
  const entry = findAchievement(id)!
  const task = taskOf(entry, level)
  const step = entry.steps[level - 1]
  return { id, title: entry.title, how: { en: fillStep(task.en, step), de: task.de && fillStep(task.de, step, "de-DE") }, metal: metalOf(entry, level) }
}

/** The bot reports what happened on a server since the last time. Returns what is new, for its messages. */
export const progress = async (input: Record<string, unknown>, db: Db = community()): Promise<{ news: News[] }> => {
  const guildId = clean(input.guildId, 32)
  if (!isDiscordId(guildId)) return { news: [] }
  const given = (input.server ?? {}) as Record<string, unknown>
  const before = (await db.serverProgress.findUnique({ where: { guildId } }))?.counts ?? {}
  // Old months lose their rare titles, so a number may get smaller. The highest one counts.
  const counts = Object.fromEntries(SERVER_NUMBERS.map((name) => [name, Math.max(number(given[name]), number(before[name]))]))
  await db.serverProgress.upsert({ where: { guildId }, update: { counts }, create: { guildId, counts } })
  const news: News[] = (await unlock("server", guildId, await serverCounts(guildId, db), db)).map(({ id, level }) => ({ subject: "server", ...words(id, level) }))
  for (const person of (Array.isArray(input.people) ? input.people : []).slice(0, 100) as Array<Record<string, unknown>>) {
    if (!isDiscordId(person?.id)) continue
    const fresh = await unlock("person", person.id, { songs: number(person.songs), favorites: number(person.favorites), servers: number(person.servers) }, db)
    const quiet = fresh.length && (await db.communityMember.findUnique({ where: { discordId: person.id } }))?.achievementMessages === false
    if (!quiet) news.push(...fresh.map(({ id, level }) => ({ subject: "person" as const, userId: person.id as string, ...words(id, level) })))
  }
  return { news }
}

/** Unlocked levels of a person after a fresh look, and whether their songs are counted at all. */
export const refreshPerson = async (discordId: string, db: Db = community()) => {
  const music = await musicCounts(discordId).catch(() => null)
  const counts = { ...(await siteCounts(discordId, db)), ...(music?.counts ?? {}) }
  await orEmpty(unlock("person", discordId, counts, db), [])
  return { unlocked: await unlocksOf("person", discordId, db), counts, musicOn: music ? music.on : null }
}
