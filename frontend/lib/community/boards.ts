import { callGuildAction } from "../bot-status"
import { community, CommunityError, type Db } from "./core"
import { friendIds } from "./friends"

export type BoardRow = { name: string; handle: string | null; songs: number; me: boolean }
type Call = typeof callGuildAction

const nameOf = (id: string, settings: Array<{ discordId: string; handle: string; profileName: string | null }>, profiles: Array<{ discordId: string; displayName: string | null; username: string | null }>) => {
  const profile = profiles.find((entry) => entry.discordId === id)
  return settings.find((entry) => entry.discordId === id)?.profileName || profile?.displayName || profile?.username || null
}

/** Songs of these people in this month. The bot leaves out everybody who has not switched the counting on. */
const rank = async (ids: string[], me: string | null, db: Db, call: Call): Promise<BoardRow[]> => {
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
    return name ? [{ name, handle: handle ?? null, songs: songs[id], me: id === me }] : []
  })
}

/** Over all servers, only people who have agreed to exactly this. */
export const worldBoard = async (me: string | null, db: Db = community(), call: Call = callGuildAction) => {
  const people = await db.communityMember.findMany({ where: { worldRanking: true }, select: { discordId: true }, take: 2000 })
  return rank(people.map((row: { discordId: string }) => row.discordId), me, db, call)
}

/** Friends have both agreed to see each other. */
export const friendBoard = async (me: string, db: Db = community(), call: Call = callGuildAction) => rank([me, ...(await friendIds(me, db))], me, db, call)

/** One server, for the people on it. Shows whoever has switched the counting on, like the statistics of the server. */
export const serverBoard = async (guildId: string, me: string, call: Call = callGuildAction): Promise<BoardRow[]> => {
  const { status, body } = await call(guildId, "stats", { period: "month", actorId: me })
  if (status !== 200) throw new CommunityError(body.error === "bot_not_on_server" ? "bot_not_on_server" : "bot_unreachable", status === 404 ? 404 : 503)
  const people = ((body.result as { people?: Array<{ id: string; name: string; songs: number }> } | undefined)?.people ?? [])
  return people.map((person) => ({ name: person.name, handle: null, songs: person.songs, me: person.id === me }))
}
