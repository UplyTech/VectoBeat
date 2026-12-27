/** The festive days, by the calendar of the visitor. Small changes only, see useSeason. */
export type Season =
  | { id: "halloween" }
  | { id: "winter"; /** Burning candles during Advent, null at Christmas and after it */ candles: number | null }
  | { id: "newyear"; year: number }
  | { id: "birthday"; years: number }

/** VectoBeat began in March 2021. The first week of March is its birthday. */
export const BORN = 2021
const BIRTHDAY_DAYS = 7
const DAY = 86_400_000

/** First Sunday of Advent: the fourth Sunday before Christmas Day. */
export const firstAdvent = (year: number) => {
  const christmasEve = new Date(year, 11, 24)
  return new Date(year, 11, 24 - christmasEve.getDay() - 21)
}

export const seasonAt = (now: Date): Season | null => {
  const [year, month, day] = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
  if (month === 10 && day >= 24) return { id: "halloween" }
  if (month === 12 && day === 31) return { id: "newyear", year: year + 1 }
  if (month === 1 && day === 1) return { id: "newyear", year }
  if (month === 3 && day <= BIRTHDAY_DAYS && year > BORN) return { id: "birthday", years: year - BORN }
  const advent = firstAdvent(year)
  if (now >= advent && month >= 11) {
    if (month === 12 && day >= 24) return { id: "winter", candles: null }
    // Whole days between two dates, so that the change of the clocks does not matter.
    const days = Math.round((new Date(year, month - 1, day).getTime() - advent.getTime()) / DAY)
    return { id: "winter", candles: Math.min(4, Math.floor(days / 7) + 1) }
  }
  return null
}

/** `?date=2026-10-31` shows the website as on that day, to look at it beforehand. */
export const clockOf = (search: string, now = new Date()) => {
  const [, year, month, day] = /[?&]date=(\d{4})-(\d{2})-(\d{2})(?:&|$)/.exec(search) ?? []
  return year ? new Date(Number(year), Number(month) - 1, Number(day), 12) : now
}
