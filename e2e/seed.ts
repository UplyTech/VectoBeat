/**
 * Fills an empty test database with one person, three servers and one Pro plan, through the
 * same functions as the website. Started from frontend/ (npm run seed), so "@/" points there.
 */
import { persistUserProfile, recordLoginSession, upsertSubscription } from "@/lib/db"
import { getPrismaClient } from "@/lib/prisma"
import { hashSessionToken } from "@/lib/session"
import { GUARDED, PERSON, SERVERS } from "./people"

const DAY = 86_400_000

const seed = async () => {
  const name = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1)
  if (!/e2e/.test(name)) throw new Error(`The database is called "${name}". Test data only goes into one with "e2e" in its name.`)

  await persistUserProfile({
    id: PERSON.id, username: PERSON.name, displayName: PERSON.name, email: "mila@example.com", avatarUrl: null,
    guilds: Object.values(SERVERS).map((server) => ({ ...server, hasBot: server !== SERVERS.withoutBot, isAdmin: true })),
    // Nobody asks Discord during the tests: these rights stay fresh.
    guildsAt: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  } as Parameters<typeof persistUserProfile>[0])
  // The question whether the profile may be seen lies over the page until it is answered.
  await getPrismaClient()!.communityMember.upsert({ where: { discordId: PERSON.id }, create: { discordId: PERSON.id, profileChoiceAt: new Date() }, update: { profileChoiceAt: new Date() } })
  const now = Date.now()
  const plan = await upsertSubscription({
    id: "e2e-pro", discordId: PERSON.id, guildId: SERVERS.pro.id, guildName: SERVERS.pro.name, tier: "pro", status: "active", monthlyPrice: 0,
    currentPeriodStart: new Date(now - 5 * DAY), currentPeriodEnd: new Date(now + 25 * DAY),
  } as Parameters<typeof upsertSubscription>[0])
  const session = await recordLoginSession({ discordId: PERSON.id, sessionHash: hashSessionToken(PERSON.session), userAgent: "e2e", ipAddress: null } as Parameters<typeof recordLoginSession>[0])
  await persistUserProfile({ id: GUARDED.id, username: GUARDED.name, displayName: GUARDED.name, email: "jonas@example.com", avatarUrl: null, guilds: [], guildsAt: new Date(now + 30 * DAY).toISOString() } as Parameters<typeof persistUserProfile>[0])
  await getPrismaClient()!.communityMember.upsert({ where: { discordId: GUARDED.id }, create: { discordId: GUARDED.id, profileChoiceAt: new Date() }, update: { profileChoiceAt: new Date() } })
  const guard = { twoFactorEnabled: true, twoFactorSecret: GUARDED.secret, backupCodesRemaining: 0, twoFactorLastStep: null }
  await getPrismaClient()!.userSecurity.upsert({ where: { discordId: GUARDED.id }, create: { discordId: GUARDED.id, ...guard }, update: guard })
  await recordLoginSession({ discordId: GUARDED.id, sessionHash: hashSessionToken(GUARDED.session), userAgent: "e2e", ipAddress: null } as Parameters<typeof recordLoginSession>[0])
  if (!plan || !session) throw new Error("Plan or session was not saved.")
  await getPrismaClient()?.$disconnect()
  console.log("Test data is in place.")
  // The website keeps timers and connections open.
  process.exit(0)
}

seed().catch((error) => {
  console.error(error)
  process.exit(1)
})
