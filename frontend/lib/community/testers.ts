import { changed, remembered } from "../site-cache"
import { unlock } from "./achievement-store"
import { clean, community, CommunityError, type Db } from "./core"
import { errand } from "./outbox"

/** waiting: signed up. in: tests with us. out: declined, or the test is over for them. */
export type TesterState = "waiting" | "in" | "out"
export type Tester = { discordId: string; name: string; guildId: string; guildName: string; wish: string; showName: boolean; state: TesterState; createdAt: string; decidedAt: string | null }
type Env = Record<string, string | undefined>

const DAY_MS = 86_400_000
/** So long does a tester have Pro if no end of the test is set. */
export const TEST_DAYS = 60
const SOURCE = "tester"

/** End of the test from TEST_PHASE_ENDS, or null if it is open-ended. */
export const testEnds = (env: Env = process.env): Date | null => {
  const at = new Date(env.TEST_PHASE_ENDS?.trim() || NaN)
  return Number.isNaN(at.getTime()) ? null : at
}
export const testOpen = (env: Env = process.env, now = new Date()) => (testEnds(env)?.getTime() ?? Infinity) > now.getTime()

/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- row of the database or of a test */
const show = (row: any): Tester => ({ discordId: row.discordId, name: row.name, guildId: row.guildId, guildName: row.guildName, wish: row.wish, showName: row.showName, state: row.state, createdAt: row.createdAt.toISOString(), decidedAt: row.decidedAt?.toISOString() ?? null })

export const testerOf = async (discordId: string, db: Db = community()): Promise<Tester | null> => {
  const row = await db.tester.findUnique({ where: { discordId } })
  return row ? show(row) : null
}

/** Names on the page: only of people who test with us and want to be named. */
export const testerNames = remembered("community", "testers", async (): Promise<string[]> =>
  (await community().tester.findMany({ where: { state: "in", showName: true }, orderBy: { decidedAt: "asc" }, take: 500 })).map((row: { name: string }) => row.name))

/** Signs a person up, or changes what they wrote. A decision stays as it is. */
export const signUpToTest = async (person: { id: string; name: string }, guild: { id: string; name: string }, input: Record<string, unknown>, db: Db = community(), env: Env = process.env, now = new Date()) => {
  if (!testOpen(env, now)) throw new CommunityError("test_over", 409)
  const own = await db.tester.findUnique({ where: { discordId: person.id } })
  // The Pro time belongs to the server that was accepted.
  if (own?.state === "in" && own.guildId !== guild.id) throw new CommunityError("test_server_fixed", 409)
  const words = { name: clean(person.name, 80), wish: clean(input.wish, 500), showName: input.showName === true }
  const server = { guildId: guild.id, guildName: clean(guild.name, 120) }
  await db.tester.upsert({ where: { discordId: person.id }, update: { ...words, ...server }, create: { ...words, ...server, discordId: person.id, state: "waiting" } })
  changed("community")
}

const endPro = (guildId: string, db: Db, now: Date) => db.proDay.updateMany({ where: { guildId, source: SOURCE, endsAt: { gt: now } }, data: { endsAt: now } })

/** The person wants to stop. Their entry goes, and so does the Pro time that came with it. */
export const leaveTest = async (discordId: string, db: Db = community(), now = new Date()) => {
  const own = await db.tester.findUnique({ where: { discordId } })
  if (!own) return
  await db.tester.deleteMany({ where: { discordId } })
  if (own.state === "in") {
    await endPro(own.guildId, db, now)
    await errand({ kind: "role", userId: discordId, role: SOURCE, on: false }, db)
  }
  changed("community")
}

export const listTesters = async (db: Db = community()): Promise<Tester[]> => (await db.tester.findMany({ orderBy: { createdAt: "asc" }, take: 1000 })).map(show)

/** Decision of the team. "in" brings Pro for the server until the end of the test, the achievement and the role. */
export const decideTester = async (discordId: string, state: unknown, db: Db = community(), env: Env = process.env, now = new Date()) => {
  const row = await db.tester.findUnique({ where: { discordId } })
  if (!row) throw new CommunityError("person_missing", 404)
  if (state !== "in" && state !== "out") throw new CommunityError("not_allowed")
  if (row.state === state) return
  if (state === "in") {
    if (!testOpen(env, now)) throw new CommunityError("test_over", 409)
    const endsAt = testEnds(env) ?? new Date(now.getTime() + TEST_DAYS * DAY_MS)
    await db.proDay.create({ data: { guildId: row.guildId, guildName: row.guildName, discordId, source: SOURCE, days: Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS), startsAt: now, endsAt } })
    await unlock("person", discordId, { tests: 1 }, db)
  } else if (row.state === "in") await endPro(row.guildId, db, now)
  if (state === "in" || row.state === "in") await errand({ kind: "role", userId: discordId, role: SOURCE, on: state === "in" }, db)
  await db.tester.updateMany({ where: { discordId }, data: { state, decidedAt: now } })
  changed("community")
}
