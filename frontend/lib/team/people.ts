import { cleanText, TeamError } from "./errors"
import { teamDb, type Db } from "./tickets"

const LIMIT = 25
const iso = (value: unknown) => (value ? new Date(value as string).toISOString() : null)

/** Accounts and servers that match a name, an ID or a mail address. Without a question the latest accounts. */
export const findPeople = async (query: unknown, db: Db = teamDb()) => {
  const q = cleanText(query, 100)
  const byMail: Db[] = q.includes("@") ? await db.userContact.findMany({ where: { email: { contains: q.toLowerCase() } }, take: LIMIT }) : []
  const [profiles, plans]: [Db[], Db[]] = await Promise.all([
    db.userProfile.findMany({
      where: q ? { OR: [{ discordId: q }, { username: { contains: q } }, { displayName: { contains: q } }, { discordId: { in: byMail.map((row) => row.discordId) } }] } : {},
      orderBy: { lastSeen: "desc" },
      take: LIMIT,
      select: { discordId: true, username: true, displayName: true, avatarUrl: true, guildCount: true, lastSeen: true },
    }),
    q ? db.subscription.findMany({ where: { OR: [{ guildId: q }, { guildName: { contains: q } }] }, orderBy: { createdAt: "desc" }, take: LIMIT }) : [],
  ])
  const roles: Db[] = await db.userRole.findMany({ where: { discordId: { in: profiles.map((row) => row.discordId) } } })
  return {
    people: profiles.map((row) => ({ id: row.discordId as string, name: (row.displayName ?? row.username ?? row.discordId) as string, username: (row.username as string | null) ?? null, avatarUrl: (row.avatarUrl as string | null) ?? null, servers: (row.guildCount as number) ?? 0, lastSeen: iso(row.lastSeen), role: (roles.find((role) => role.discordId === row.discordId)?.role as string) ?? "member" })),
    servers: plans.map((row) => ({ id: row.guildId as string, name: (row.guildName ?? row.guildId) as string, tier: row.tier as string, status: row.status as string, owner: row.discordId as string })),
  }
}
export type PeopleFound = Awaited<ReturnType<typeof findPeople>>

/** One account as support needs it. No address, no birth date, no IP; sign-ins come from the logged route. */
export const readPerson = async (id: string, db: Db = teamDb()) => {
  const profile: Db | null = /^\d{5,32}$/.test(id) ? await db.userProfile.findUnique({ where: { discordId: id }, select: { discordId: true, username: true, displayName: true, avatarUrl: true, guildCount: true, lastSeen: true, profileSettings: { select: { handle: true } } } }) : null
  if (!profile) throw new TeamError(404, "not_found")
  const where = { where: { discordId: id } }
  const [contact, role, security, privacy, preference, sessions, plans, settings, bans]: Array<Db & Db[]> = await Promise.all([
    db.userContact.findUnique(where), db.userRole.findUnique(where), db.userSecurity.findUnique(where), db.userPrivacy.findUnique(where), db.userPreference.findUnique(where),
    db.userSession.findMany({ where: { discordId: id, revokedAt: null }, orderBy: { lastActive: "desc" } }),
    db.subscription.findMany({ ...where, orderBy: { createdAt: "desc" } }), db.serverSetting.findMany({ ...where, select: { guildId: true, updatedAt: true } }), db.userInfraction.findMany({ ...where, orderBy: { createdAt: "desc" } }),
  ])
  const tickets: number = contact?.email ? await db.contactMessage.count({ where: { email: contact.email } }) : 0
  return {
    id,
    name: (profile.displayName ?? profile.username ?? id) as string,
    username: (profile.username as string | null) ?? null,
    avatarUrl: (profile.avatarUrl as string | null) ?? null,
    email: (contact?.email as string | null) ?? null,
    handle: privacy?.profilePublic ? ((profile.profileSettings?.handle as string | null) ?? null) : null,
    servers: (profile.guildCount as number) ?? 0,
    lastSeen: iso(profile.lastSeen),
    language: (preference?.preferredLanguage as string) || null,
    role: (role?.role as string) ?? "member",
    twoFactor: { on: Boolean(security?.twoFactorEnabled), locked: Boolean(security && (security.twoFactorConsecutiveFailures >= 100 || (security.twoFactorLockedUntil && security.twoFactorLockedUntil > new Date()))) },
    devices: sessions.length as number,
    plans: plans.map((plan: Db) => ({ id: plan.id as string, server: (plan.guildName ?? plan.guildId) as string, guildId: plan.guildId as string, tier: plan.tier as string, status: plan.status as string, until: iso(plan.currentPeriodEnd)! })),
    settingsFor: settings.map((row: Db) => row.guildId as string),
    bans: bans.map((ban: Db) => ({ id: ban.id as string, type: ban.type as string, reason: ban.reason as string, at: iso(ban.createdAt)! })),
    tickets,
  }
}
export type Person = Awaited<ReturnType<typeof readPerson>>
