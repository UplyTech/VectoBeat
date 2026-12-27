import { callGuildAction } from "../bot-status"
import { remembered } from "../site-cache"
import { community, CommunityError, type Db } from "./core"
import { friendIds } from "./friends"

export type BoardRow = { name: string; handle: string | null; songs: number; me: boolean }
type Call = typeof callGuildAction
/** Stays on the server, because it names people by ID. */
type Ranked = Omit<BoardRow, "me"> & { id: string }
const seenBy = (me: string | null, rows: Ranked[]): BoardRow[] => rows.map(({ id, ...row }) => ({ ...row, me: id === me }))

const nameOf = (id: string, settings: Array<{ discordId: string; handle: string; profileName: string | null }>, profiles: Array<{ discordId: string; displayName: string | null; username: string | null }>) => {
  const profile = profiles.find((entry) => entry.discordId === id)
  return settings.find((entry) => entry.discordId === id)?.profileName || profile?.displayName || profile?.username || null
}

/** Songs of these people in this month. The bot leaves out everybody who has not switched the counting on. */
const rank = async (ids: string[], db: Db, call: Call): Promise<Ranked[]> => {
  if (!ids.length) return []
  const { status, body } = await call("0", "people-songs", { ids })
  if (status !== 200) throw new CommunityError("bot_unreachable", 503)
  const songs = (body.result ?? {}) as Record<string, number>
  const listed = ids.filter((id) => songs[id] > 0).sort((a, b) => songs[b] - songs[a]).slice(0, 50)
  const where = { discordId: { in: listed } }
  const [settings, profiles, open] = await Promise.all([db.userProfileSetting.findMany({ where }), db.userProfile.findMany({ where, select: { discordId: true, displayName: true, username: true } }), db.userPrivacy.findMany({ where: { ...where, profilePublic: true } })])
  return listed.flatMap((id) => {
    const name = nameOf(id, settings, profiles)
    const handle = open.some((entry: { discordId: string }) => entry.discordId === id) ? settings.find((entry: { discordId: string }) => entry.discordId === id)?.handle : null
    return name ? [{ id, name, handle: handle ?? null, songs: songs[id] }] : []
  })
}

/** Over all servers, only people who have agreed to exactly this. */
export const loadWorldBoard = async (db: Db = community(), call: Call = callGuildAction) => {
  const people = await db.communityMember.findMany({ where: { worldRanking: true }, select: { discordId: true }, take: 2000 })
  return rank(people.map((row: { discordId: string }) => row.discordId), db, call)
}
/** Read again every hour, and at once when somebody joins or leaves the ranking. */
const keptBoard = remembered("community", "world-board", () => loadWorldBoard())
export const worldBoard = async (me: string | null) => seenBy(me, await keptBoard())

/** Friends have both agreed to see each other. Personal, so it is read fresh. */
export const friendBoard = async (me: string, db: Db = community(), call: Call = callGuildAction) => seenBy(me, await rank([me, ...(await friendIds(me, db))], db, call))

/** One server, for the people on it. Shows whoever has switched the counting on, like the statistics of the server. */
export const serverBoard = async (guildId: string, me: string, call: Call = callGuildAction): Promise<BoardRow[]> => {
  const { status, body } = await call(guildId, "stats", { period: "month", actorId: me })
  if (status !== 200) throw new CommunityError(body.error === "bot_not_on_server" ? "bot_not_on_server" : "bot_unreachable", status === 404 ? 404 : 503)
  const people = ((body.result as { people?: Array<{ id: string; name: string; songs: number }> } | undefined)?.people ?? [])
  return people.map((person) => ({ name: person.name, handle: null, songs: person.songs, me: person.id === me }))
}
