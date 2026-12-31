import { changed, remembered } from "../site-cache"
import { checkPerson, serverCounts, unlock } from "./achievement-store"
import { clean, community, CommunityError, isDuplicate, orEmpty, type Db } from "./core"
import { mayWrite } from "./members"
import { errand } from "./outbox"
import { POINTS } from "./point-rules"
import { book } from "./points"
import { visibilityFor } from "./word-filter"

const DAY_MS = 86_400_000
const berlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" })
const dayOf = (moment: Date) => new Date(`${berlin.format(moment)}T00:00:00Z`)

/** ISO week in German time, for example 2027-W01. It begins on Monday. */
export const weekOf = (moment: Date) => {
  const day = dayOf(moment)
  // The week belongs to the year of its Thursday.
  const thursday = new Date(day.getTime() + (3 - ((day.getUTCDay() + 6) % 7)) * DAY_MS)
  const first = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return `${thursday.getUTCFullYear()}-W${String(1 + Math.floor((thursday.getTime() - first) / DAY_MS / 7)).padStart(2, "0")}`
}
export const monthOf = (moment: Date) => berlin.format(moment).slice(0, 7)

const HOSTS = ["open.spotify.com", "youtube.com", "www.youtube.com", "music.youtube.com", "youtu.be", "soundcloud.com", "www.deezer.com", "deezer.com", "music.apple.com"]

/** The address of a playlist from a service that the bot knows, or null. */
export const playlistUrl = (value: unknown): string | null => {
  try {
    const url = new URL(clean(value, 300))
    return url.protocol === "https:" && HOSTS.includes(url.hostname) && !url.username ? url.toString().slice(0, 300) : null
  } catch {
    return null
  }
}

// ---------------------------------------------------------------- playlist of the week
export type Playlist = { id: string; title: string; url: string; author: string | null; votes: number; voted: boolean; mine: boolean }

type PublicPlaylist = Omit<Playlist, "voted" | "mine"> & { authorId: string | null }
export const loadPlaylists = async (week: string, db: Db = community()): Promise<PublicPlaylist[]> =>
  (await db.weeklyPlaylist.findMany({ where: { week, visibility: "public" }, orderBy: [{ votes: "desc" }, { createdAt: "asc" }], take: 50 })).map((row: Record<string, never>) => ({ id: row.id, title: row.title, url: row.url, author: row.authorName, authorId: row.authorId, votes: row.votes }))
const publicPlaylists = remembered("community", "playlists", (week: string) => loadPlaylists(week))

export const weeklyPlaylists = async (viewerId: string | null, now = new Date(), load: (_week: string) => Promise<PublicPlaylist[]> = publicPlaylists, open: () => Db = community): Promise<Playlist[]> => {
  const week = weekOf(now)
  const [rows, vote] = await Promise.all([load(week), viewerId ? open().weeklyVote.findFirst({ where: { week, voterId: viewerId } }) : null])
  return rows.map(({ authorId, ...playlist }) => ({ ...playlist, voted: vote?.playlistId === playlist.id, mine: Boolean(viewerId) && authorId === viewerId }))
}

export type GalleryPlaylist = { id: string; title: string; url: string; author: string | null; votes: number; week: string }
/** Every playlist that was ever suggested and passed the check, the latest weeks first. The same address appears once. */
export const loadGallery = async (db: Db = community()): Promise<GalleryPlaylist[]> => {
  const rows: Array<Record<string, never>> = await db.weeklyPlaylist.findMany({ where: { visibility: "public" }, orderBy: [{ week: "desc" }, { votes: "desc" }], take: 200 })
  return [...new Map(rows.toReversed().map((row) => [row.url as string, { id: row.id, title: row.title, url: row.url, author: row.authorName, votes: row.votes, week: row.week }])).values()].toReversed()
}
export const playlistGallery = remembered("community", "gallery", () => loadGallery())

/** The playlist with the most votes. In a tie the one that was there first wins, without a vote nobody does. */
export const winnerOf = async (week: string, db: Db = community()) => {
  const rows = await db.weeklyPlaylist.findMany({ where: { week, visibility: "public", votes: { gt: 0 } }, orderBy: [{ votes: "desc" }, { createdAt: "asc" }], take: 1 })
  return (rows[0] ?? null) as { id: string; title: string; url: string; authorId: string | null; authorName: string | null; votes: number } | null
}

export const suggestPlaylist = async (author: { id: string; name: unknown }, input: Record<string, unknown>, now = new Date(), db: Db = community(), allow: typeof mayWrite = mayWrite) => {
  await allow(author.id, db)
  const title = clean(input.title, 100)
  const url = playlistUrl(input.url)
  if (title.length < 3) throw new CommunityError("title_too_short")
  if (!url) throw new CommunityError("playlist_link_unknown")
  const week = weekOf(now)
  if (await db.weeklyPlaylist.findFirst({ where: { week, authorId: author.id } })) throw new CommunityError("one_playlist_per_week", 409)
  const visibility = await visibilityFor([title], db)
  await db.weeklyPlaylist.create({ data: { week, title, url, authorId: author.id, authorName: clean(author.name, 80) || null, visibility } })
  changed("community")
  return { waiting: visibility === "held" }
}

/** One vote per person and week. It can move to another playlist, but not to the own one. */
export const votePlaylist = async (voterId: string, playlistId: unknown, now = new Date(), db: Db = community()) => {
  const week = weekOf(now)
  const wanted = await db.weeklyPlaylist.findFirst({ where: { id: clean(playlistId, 64), week, visibility: "public" } })
  if (!wanted) throw new CommunityError("playlist_missing", 404)
  if (wanted.authorId === voterId) throw new CommunityError("not_the_own_one")
  const before: string | undefined = (await db.weeklyVote.findFirst({ where: { week, voterId } }))?.playlistId
  if (before === wanted.id) await db.weeklyVote.deleteMany({ where: { week, voterId } })
  else if (before) await db.weeklyVote.updateMany({ where: { week, voterId }, data: { playlistId: wanted.id } })
  else {
    try {
      await db.weeklyVote.create({ data: { week, voterId, playlistId: wanted.id } })
    } catch (error) {
      if (!isDuplicate(error)) throw error
    }
  }
  for (const id of new Set([wanted.id, before].filter(Boolean))) await db.weeklyPlaylist.updateMany({ where: { id }, data: { votes: await db.weeklyVote.count({ where: { playlistId: id } }) } })
  changed("community")
}

export const lastWinner = remembered("community", "winner", async (week: string) => {
  const winner = await winnerOf(week)
  return winner && { title: winner.title, url: winner.url, author: winner.authorName, votes: winner.votes }
})

/** Points and the concert ticket for the winner of last week. Runs often, books once. */
export const closeWeek = async (now = new Date(), db: Db = community()) => {
  const week = weekOf(new Date(now.getTime() - 7 * DAY_MS))
  const winner = await winnerOf(week, db)
  if (winner?.authorId && (await book(winner.authorId, POINTS.playlist, "playlist", week, db))) await orEmpty(checkPerson(winner.authorId, db), [])
}

// ---------------------------------------------------------------- quiz evenings and listening parties
export type EventLine = { id: string; kind: "quiz" | "party"; title: string; body: string; startsAt: string; url: string | null; servers: number; joined: string[] }
/** So long an evening stays on the page after it has begun. */
const LASTS_MS = 3 * 3600_000

type PublicEvent = Omit<EventLine, "joined"> & { guilds: string[] }
export const loadEvents = async (now = new Date(), db: Db = community()): Promise<PublicEvent[]> => {
  const rows: Array<{ id: string; kind: "quiz" | "party"; title: string; body: string; startsAt: Date; url: string | null }> = await db.communityEvent.findMany({ where: { cancelled: false, startsAt: { gt: new Date(now.getTime() - LASTS_MS) } }, orderBy: { startsAt: "asc" }, take: 10 })
  const joined: Array<{ eventId: string; guildId: string }> = await db.partyServer.findMany({ where: { eventId: { in: rows.map((row) => row.id) } } })
  return rows.map(({ id, kind, title, body, startsAt, url }) => {
    const guilds = joined.filter((entry) => entry.eventId === id).map((entry) => entry.guildId)
    return { id, kind, title, body, startsAt: startsAt.toISOString(), url, servers: guilds.length, guilds }
  })
}
const publicEvents = remembered("community", "events", () => loadEvents())

/** Evenings to come. Which servers take part is only said for the servers of the viewer. */
export const upcoming = async (guildIds: string[] = [], now = new Date(), load: () => Promise<PublicEvent[]> = publicEvents): Promise<EventLine[]> =>
  (await load()).filter((event) => new Date(event.startsAt).getTime() > now.getTime() - LASTS_MS).map(({ guilds, ...event }) => ({ ...event, joined: guilds.filter((id) => guildIds.includes(id)) }))

export const announce = async (input: Record<string, unknown>, now = new Date(), db: Db = community()) => {
  const kind = input.kind === "party" ? "party" : "quiz"
  const startsAt = new Date(clean(input.startsAt, 40))
  const title = clean(input.title, 120)
  const url = kind === "party" ? playlistUrl(input.url) : null
  if (title.length < 3) throw new CommunityError("title_too_short")
  if (!(startsAt.getTime() > now.getTime())) throw new CommunityError("time_is_over")
  if (kind === "party" && !url) throw new CommunityError("playlist_link_unknown")
  const event = await db.communityEvent.create({ data: { kind, title, body: clean(input.body, 1000), startsAt, url } })
  changed("community")
  await errand({ kind: "event", eventId: event.id }, db)
  return { id: event.id as string }
}

export const cancelEvent = async (id: unknown, db: Db = community()) => {
  await db.communityEvent.updateMany({ where: { id: clean(id, 64) }, data: { cancelled: true } })
  changed("community")
}

export const joinParty = async (person: string, guild: { id: string; name: string }, eventId: unknown, on: boolean, now = new Date(), db: Db = community()) => {
  const event = await db.communityEvent.findFirst({ where: { id: clean(eventId, 64), kind: "party", cancelled: false } })
  if (!event || event.startsAt <= now) throw new CommunityError("event_missing", 404)
  if (!on) await db.partyServer.deleteMany({ where: { eventId: event.id, guildId: guild.id, playedAt: null } })
  else {
    try {
      await db.partyServer.create({ data: { eventId: event.id, guildId: guild.id, guildName: clean(guild.name, 120), joinedBy: person } })
    } catch (error) {
      if (!isDuplicate(error)) throw error
    }
  }
  changed("community")
}

const AHEAD_MS = 15 * 60_000
const LATE_MS = 5 * 60_000

/** Parties the bot has to start in the next minutes. It waits for the exact second by itself. */
export const dueParties = async (now = new Date(), db: Db = community()) => {
  const rows = await db.communityEvent.findMany({ where: { kind: "party", cancelled: false, startsAt: { gt: new Date(now.getTime() - LATE_MS), lt: new Date(now.getTime() + AHEAD_MS) } } })
  return Promise.all(rows.map(async (row: { id: string; title: string; url: string; startsAt: Date }) => ({
    id: row.id, title: row.title, url: row.url, startsAt: row.startsAt.toISOString(),
    guilds: (await db.partyServer.findMany({ where: { eventId: row.id, playedAt: null } })).map((entry: { guildId: string }) => entry.guildId),
  })))
}

export const partyPlayed = async (eventId: string, guildId: string, db: Db = community()) => {
  const { count } = await db.partyServer.updateMany({ where: { eventId, guildId, playedAt: null }, data: { playedAt: new Date() } })
  if (count) await unlock("server", guildId, await serverCounts(guildId, db), db)
}

// ---------------------------------------------------------------- server of the month
export type MonthServer = { guildId: string; name: string; about: string; invite: string | null; month: string | null }
type Candidate = { guildId: string; guildName: string; about: string; invite: string | null; month: string | null; agreedBy: string | null }
const show = (row: Candidate): MonthServer => ({ guildId: row.guildId, name: row.guildName, about: row.about, invite: row.invite, month: row.month })

export const serversOfMonth = remembered("community", "servers", async (): Promise<MonthServer[]> => (await community().monthCandidate.findMany({ where: { month: { not: null } }, orderBy: { month: "desc" }, take: 12 })).map(show))
export const candidates = async (db: Db = community()): Promise<MonthServer[]> => (await db.monthCandidate.findMany({ where: { month: null }, orderBy: { agreedAt: "asc" }, take: 200 })).map(show)
export const candidatesOf = async (guildIds: string[], db: Db = community()): Promise<MonthServer[]> => (await db.monthCandidate.findMany({ where: { guildId: { in: guildIds } } })).map(show)

/** The server agrees to be shown. Nothing about it is public before the team has chosen it. */
export const agree = async (person: string, guild: { id: string; name: string }, input: Record<string, unknown>, db: Db = community()) => {
  const about = clean(input.about, 400)
  const link = clean(input.invite, 120)
  if (about.length < 20) throw new CommunityError("body_too_short")
  if (link && !/^https:\/\/(discord\.gg|discord\.com\/invite)\/[\w-]{2,32}$/.test(link)) throw new CommunityError("invite_link_unknown")
  if (await visibilityFor([about, guild.name], db) === "held") throw new CommunityError("words_not_allowed")
  const data = { guildName: clean(guild.name, 120), about, invite: link || null, agreedBy: person }
  await db.monthCandidate.upsert({ where: { guildId: guild.id }, update: data, create: { guildId: guild.id, ...data } })
  changed("community")
}

/** Takes the consent back. The server disappears from the page at once. */
export const disagree = async (guildId: string, db: Db = community()) => {
  await db.monthCandidate.deleteMany({ where: { guildId } })
  changed("community")
}

export const chooseServer = async (guildId: unknown, now = new Date(), db: Db = community()) => {
  const month = monthOf(now)
  const id = clean(guildId, 32)
  if (!(await db.monthCandidate.findUnique({ where: { guildId: id } }))) throw new CommunityError("server_missing", 404)
  await db.monthCandidate.updateMany({ where: { month }, data: { month: null } })
  await db.monthCandidate.update({ where: { guildId: id }, data: { month } })
  changed("community")
  await unlock("server", id, await serverCounts(id, db), db)
}
