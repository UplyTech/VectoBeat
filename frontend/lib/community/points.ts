import { community, isDuplicate, type Db } from "./core"

/** What brings points. Reviews bring none, because a paid opinion is worth nothing. */
export const POINTS = { solution: 10, idea: 25, playlist: 15 } as const
export const LEVEL_POINTS = [5, 10, 25, 50]
export const POINTS_PER_DAY = 50
export type PointReason = keyof typeof POINTS | "achievement" | "redeemed"

/** Books points once for the same matter. Returns false if they were booked before. */
export const book = async (discordId: string, amount: number, reason: PointReason, ref: string, db: Db = community()) => {
  if (await db.pointBooking.findFirst({ where: { discordId, reason, ref } })) return false
  try {
    await db.pointBooking.create({ data: { discordId, amount, reason, ref } })
    return true
  } catch (error) {
    if (isDuplicate(error)) return false
    throw error
  }
}

export const takeBack = async (reason: PointReason, ref: string, db: Db = community()) => void (await db.pointBooking.deleteMany({ where: { reason, ref } }))

type Booking = { id: string; amount: number; reason: PointReason; ref: string; createdAt: Date }

export const account = async (discordId: string, db: Db = community()): Promise<{ balance: number; bookings: Booking[] }> => {
  const bookings: Booking[] = await db.pointBooking.findMany({ where: { discordId }, orderBy: { createdAt: "desc" } })
  return { balance: bookings.reduce((sum, row) => sum + row.amount, 0), bookings }
}
