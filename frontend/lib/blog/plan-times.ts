/** Days and times for new articles. */
import type { Db } from "@/lib/community/core"
import { ID } from "./plan-entries"

export const DAY_MS = 86_400_000
export type PlanSettings = { running: boolean; hour: number; everyDays: number; timeZone: string; startedAt: Date | null; nextAt: Date | null; mailedUntil: Date }

// ---------------------------------------------------------------- times
/** "2027-03-28", the day at this moment in the time zone. */
export const dayOf = (at: Date, timeZone: string) => at.toLocaleDateString("sv-SE", { timeZone })

export const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)

/** The moment at which the clock in the time zone shows this day and hour, in summer and in winter. */
export const slotOn = (day: string, hour: number, timeZone: string) => {
  const wanted = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`)
  const shown = (at: number) => Date.parse(`${new Date(at).toLocaleString("sv-SE", { timeZone }).replace(" ", "T")}Z`)
  // Twice, because the first guess can lie on the other side of the change of the clocks.
  const guess = wanted - (shown(wanted) - wanted)
  return new Date(guess - (shown(guess) - wanted))
}

type Clock = Pick<PlanSettings, "hour" | "everyDays" | "timeZone">

/** Counted from the day of the article before, so that two never come shortly after each other when the server was away. */
export const slotAfter = (now: Date, { hour, everyDays, timeZone }: Clock) => slotOn(addDays(dayOf(now, timeZone), everyDays), hour, timeZone)

export const nextTime = (now: Date, { hour, timeZone }: Clock) => {
  const today = slotOn(dayOf(now, timeZone), hour, timeZone)
  return today > now ? today : slotOn(addDays(dayOf(now, timeZone), 1), hour, timeZone)
}

// ---------------------------------------------------------------- reading
export const planSettings = async (db: Db, now = new Date()): Promise<PlanSettings> => {
  const read = () => db.blogPlanSettings.findUnique({ where: { id: ID } })
  const known = await read()
  if (known) return known
  // Everything that is there already counts as told, the weekly mail begins with what comes now.
  await db.blogPlanSettings.createMany({ data: [{ id: ID, running: false, hour: 17, everyDays: 2, timeZone: "Europe/Berlin", startedAt: null, nextAt: null, mailedUntil: now }], skipDuplicates: true })
  return read()
}
