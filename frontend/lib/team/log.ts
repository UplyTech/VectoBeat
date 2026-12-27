import { teamDb, type Db } from "./tickets"

export type LogEntry = { id: string; at: string; who: string; area: string; action: string; target: string | null; details: Record<string, unknown> | null; ok: boolean | null }

/** What the team did, newest first. Looks at accounts (sign-ins, lifted 2FA locks) have a log of their own and are mixed in. */
export const readTeamLog = async ({ area, page = 0 }: { area?: string | null; page?: number } = {}, db: Db = teamDb()): Promise<{ entries: LogEntry[]; more: boolean }> => {
  const size = 50
  const until = (Math.max(0, Math.min(100, Math.floor(page) || 0)) + 1) * size
  const [team, accounts]: [Db[], Db[]] = await Promise.all([
    db.teamAudit.findMany({ where: area ? { area } : {}, orderBy: { createdAt: "desc" }, take: until + 1 }),
    !area || area === "people" ? db.automationAction.findMany({ where: { guildId: { startsWith: "account:" }, category: "admin" }, orderBy: { createdAt: "desc" }, take: until + 1 }) : [],
  ])
  const actors = [...new Set(accounts.map((row) => row.metadata?.actorId).filter(Boolean))]
  const names: Db[] = actors.length ? await db.userProfile.findMany({ where: { discordId: { in: actors } }, select: { discordId: true, displayName: true, username: true } }) : []
  const nameOf = (id: string) => {
    const profile = names.find((row) => row.discordId === id)
    return profile?.displayName ?? profile?.username ?? id
  }
  const all = [
    ...team.map((row) => ({ id: row.id, at: new Date(row.createdAt).toISOString(), who: row.actorName ?? row.actorId, area: row.area, action: row.action, target: row.target ?? null, details: row.details ?? null, ok: row.ok ?? null })),
    ...accounts.map((row) => ({ id: row.id, at: new Date(row.createdAt).toISOString(), who: nameOf(row.metadata?.actorId ?? ""), area: "people", action: row.action, target: String(row.guildId).slice(8), details: null, ok: true })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1))
  return { entries: all.slice(until - size, until), more: all.length > until }
}
