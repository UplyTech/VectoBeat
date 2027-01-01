/** Servers of the month. */
import { changed, remembered } from "../site-cache"
import { serverCounts, unlock } from "./achievement-store"
import { clean, community, CommunityError, type Db } from "./core"
import { visibilityFor } from "./word-filter"
import { berlin } from "./events-playlists"

export const monthOf = (moment: Date) => berlin.format(moment).slice(0, 7)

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
