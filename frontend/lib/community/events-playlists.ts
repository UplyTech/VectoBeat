/** Playlists of the week. */
import { changed, remembered } from "../site-cache"
import { checkPerson } from "./achievement-store"
import { clean, community, CommunityError, isDuplicate, orEmpty, type Db } from "./core"
import { mayWrite } from "./members"
import { POINTS } from "./point-rules"
import { book } from "./points"
import { visibilityFor } from "./word-filter"

const DAY_MS = 86_400_000
export const berlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" })
const dayOf = (moment: Date) => new Date(`${berlin.format(moment)}T00:00:00Z`)

/** ISO week in German time, for example 2027-W01. It begins on Monday. */
export const weekOf = (moment: Date) => {
  const day = dayOf(moment)
  // The week belongs to the year of its Thursday.
  const thursday = new Date(day.getTime() + (3 - ((day.getUTCDay() + 6) % 7)) * DAY_MS)
  const first = Date.UTC(thursday.getUTCFullYear(), 0, 1)
  return `${thursday.getUTCFullYear()}-W${String(1 + Math.floor((thursday.getTime() - first) / DAY_MS / 7)).padStart(2, "0")}`
}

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
