import type { Track } from "./use-music"

export type Evening = {
  /** The day the evening began */
  day: Date
  songs: number
  first: Track
  last: Track
  /** Hours counted from that day's midnight, so 25.5 is half past one at night. */
  from: number
  to: number
  /** Who has added more than half of the songs */
  most: string | null
}

/** Songs until six in the morning belong to the evening before. */
export const DAY_STARTS = 6

/** The history is newest first, and so is the result. */
export const groupEvenings = (history: Track[], limit: number): Evening[] => {
  const byDay = new Map<number, Track[]>()
  for (const track of history) {
    if (!track.playedAt) continue
    const at = new Date(track.playedAt)
    const day = new Date(at.getFullYear(), at.getMonth(), at.getDate() - (at.getHours() < DAY_STARTS ? 1 : 0)).getTime()
    byDay.set(day, [...(byDay.get(day) ?? []), track])
  }
  return [...byDay].sort(([a], [b]) => b - a).slice(0, limit).map(([day, newestFirst]) => {
    const tracks = [...newestFirst].sort((a, b) => Date.parse(a.playedAt!) - Date.parse(b.playedAt!))
    const first = tracks[0]
    const last = tracks[tracks.length - 1]
    const hour = (track: Track) => (Date.parse(track.playedAt!) - day) / 3_600_000
    const wishes = new Map<string, number>()
    for (const { requesterName } of tracks) if (requesterName) wishes.set(requesterName, (wishes.get(requesterName) ?? 0) + 1)
    return {
      day: new Date(day),
      songs: tracks.length,
      first,
      last,
      from: hour(first),
      to: hour(last) + last.duration / 3_600_000,
      // Older songs name only who has agreed, so nobody is called the most active one because the others are missing.
      most: [...wishes].find(([, count]) => count * 2 > tracks.length)?.[0] ?? null,
    }
  })
}
