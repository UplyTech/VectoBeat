export type Hours = number[][]

/** The evening begins at six in the morning, so that the night belongs to the day before. */
export const HOUR_ORDER = Array.from({ length: 24 }, (_, i) => (i + 6) % 24)

/** Weekday and hours in which most songs run: the best hour, and its neighbours with at least half as many. */
export const busiest = (hours: Hours) => {
  const total = hours.flat().reduce((sum, songs) => sum + songs, 0)
  if (!total) return null
  const rows = hours.map((day) => HOUR_ORDER.map((hour) => day[hour]))
  const top = Math.max(...rows.flat())
  const weekday = rows.findIndex((row) => row.includes(top))
  const row = rows[weekday]
  let first = row.indexOf(top)
  let last = first
  while (first > 0 && row[first - 1] * 2 >= top) first -= 1
  while (last < 23 && row[last + 1] * 2 >= top) last += 1
  const songs = row.slice(first, last + 1).reduce((sum, value) => sum + value, 0)
  return { weekday, from: HOUR_ORDER[first], to: (HOUR_ORDER[last] + 1) % 24, songs, share: songs / total }
}

/** Change against the time before. Below a tenth it counts as the same. */
export const compare = (now: number, before: number) => {
  if (!before) return null
  const percent = Math.round((now / before - 1) * 100)
  return { kind: Math.abs(percent) < 10 ? ("same" as const) : percent > 0 ? ("more" as const) : ("less" as const), percent }
}
