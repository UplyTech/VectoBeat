import { changed, remembered } from "../site-cache"
import { serverCounts, unlock } from "./achievement-store"
import { clean, community, CommunityError, isDuplicate, type Db } from "./core"
import { errand } from "./outbox"
import { playlistUrl } from "./events-playlists"

export {
  weekOf,
  playlistUrl,
  loadPlaylists,
  weeklyPlaylists,
  loadGallery,
  playlistGallery,
  winnerOf,
  suggestPlaylist,
  votePlaylist,
  lastWinner,
  closeWeek,
} from "./events-playlists"
export type { Playlist, GalleryPlaylist } from "./events-playlists"
export { monthOf, serversOfMonth, candidates, candidatesOf, agree, disagree, chooseServer } from "./events-servers"
export type { MonthServer } from "./events-servers"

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
