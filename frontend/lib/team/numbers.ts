import { getBotStatus, parseGuildIds } from "@/lib/bot-status"
import { community, type Db } from "@/lib/community/core"
import { may } from "./roles"
import { countNewErrors } from "./sentry"
import type { Env } from "./service"
import { settingsEnv } from "@/lib/settings"

/** What happened today: servers, setup, trouble, money. Sums only, no server is named. */
const DAY_MS = 86_400_000
const dayOf = (at: Date) => at.toLocaleDateString("sv-SE", { timeZone: "Europe/Berlin" })
const DAYS = 14

/** The bot reports each server that adds or removes it, without saying which. */
export const countServer = async (what: "joined" | "lost", db: Db = community(), now = new Date()) => {
  const day = dayOf(now)
  await db.teamDay.upsert({ where: { day }, update: { [what]: { increment: 1 } }, create: { day, [what]: 1 } })
}

type Deps = { db?: Db; now?: Date; env?: Env; servers?: () => Promise<string[]>; errors?: () => Promise<number> }
const amount = (value: string | undefined) => {
  const number = Number(value?.trim().replace(",", "."))
  return value?.trim() && Number.isFinite(number) && number >= 0 ? number : null
}

export const readNumbers = async (role: unknown, { db = community(), now = new Date(), env = settingsEnv(), servers = async () => parseGuildIds(await getBotStatus()), errors = () => countNewErrors({ env }) }: Deps = {}) => {
  const sum = (rows: Db[]) => Math.round(rows.reduce((total, row) => total + Number(row.monthlyPrice), 0) * 100) / 100
  const since = dayOf(new Date(now.getTime() - (DAYS - 1) * DAY_MS))
  const [latest, before, days, ids, newErrors, plans]: [Db | null, Db | null, Db[], string[], number | null, Db[]] = await Promise.all([
    newest(db, { lte: now }),
    newest(db, { lte: new Date(now.getTime() - DAY_MS) }),
    db.teamDay.findMany({ where: { day: { gte: since } } }),
    servers().catch(() => []),
    errors().catch(() => null),
    may(role, "plans", "change") ? db.subscription.findMany({ where: { status: { in: ["active", "trialing", "past_due"] } }, select: { monthlyPrice: true } }) : [],
  ])
  const [opened, played]: number[] = ids.length ? await Promise.all([db.serverSetting.count({ where: { guildId: { in: ids } } }), db.serverProgress.count({ where: { guildId: { in: ids } } })]) : [0, 0]
  const byDay = new Map(days.map((row) => [row.day as string, { joined: row.joined as number, lost: row.lost as number }]))
  const list = Array.from({ length: DAYS }, (_, index) => {
    const day = dayOf(new Date(now.getTime() - (DAYS - 1 - index) * DAY_MS))
    return { day, ...(byDay.get(day) ?? { joined: 0, lost: 0 }) }
  })
  const { joined, lost } = list[DAYS - 1]
  return {
    servers: (latest?.guildCount as number | undefined) ?? null,
    before: (before?.guildCount as number | undefined) ?? null,
    today: { joined, lost },
    days: list,
    /** Of the servers with the bot: who has opened the settings, and where music has played. */
    setUp: ids.length ? { servers: ids.length, opened, played } : null,
    outages: (latest?.incidents24h as number | undefined) ?? null,
    errors: newErrors,
    money: may(role, "plans", "change") ? { income: sum(plans), costs: amount(env.TEAM_MONTHLY_COSTS) } : null,
  }
}
export type Numbers = Awaited<ReturnType<typeof readNumbers>>

const newest = async (db: Db, recordedAt: Record<string, Date>): Promise<Db | null> => (await db.botMetricSnapshot.findMany({ where: { recordedAt }, orderBy: { recordedAt: "desc" }, take: 1 }))[0] ?? null
