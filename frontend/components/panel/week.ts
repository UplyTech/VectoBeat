export type Remind = { minutes: number; channelId: string }
export type Entry = {
  id: string
  playlist: string
  /** 0 is Monday */
  days: number[]
  time: string
  timezone?: string
  channelId: string
  enabled: boolean
  remind?: Remind | null
  problem?: "playlist_gone" | "channel_gone" | "reminder_gone" | null
  /** Length of the playlist in milliseconds */
  duration?: number
}
export type Block = { entry: Entry; day: number; from: number; to: number; lane: number; lanes: number }

const DAY = 24 * 60
/** The week shows the hours from five in the afternoon. What is earlier stands above them. */
export const EVENING_FROM = 17 * 60
export const EVENING_HOURS = [17, 18, 19, 20, 21, 22, 23]
/** Enough height for time and name. */
const SHORTEST = 45

export const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(":").map(Number)
  return hours * 60 + minutes
}
export const timeOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`

/** Where each entry stands in the week. Entries at the same time stand next to each other. */
export const blocksOf = (entries: Entry[]) => {
  const all = entries
    .flatMap((entry) => entry.days.map((day) => ({ entry, day, start: minutesOf(entry.time) })))
    .sort((a, b) => a.day - b.day || a.start - b.start)
  const earlier = all.filter(({ start }) => start < EVENING_FROM)
  const evening: Block[] = []
  let group: Block[] = []
  for (const { entry, day, start } of all) {
    if (start < EVENING_FROM) continue
    const from = Math.min(start, DAY - SHORTEST)
    const to = Math.min(DAY, Math.max(from + SHORTEST, start + Math.round((entry.duration ?? 0) / 60_000)))
    if (group.length && (group[0].day !== day || from >= Math.max(...group.map((block) => block.to)))) group = []
    const taken = new Set(group.filter((block) => block.to > from).map((block) => block.lane))
    let lane = 0
    while (taken.has(lane)) lane += 1
    const block = { entry, day, from, to, lane, lanes: 1 }
    group.push(block)
    evening.push(block)
    const lanes = Math.max(...group.map((other) => other.lane)) + 1
    for (const other of group) other.lanes = lanes
  }
  return { evening, earlier }
}

/** Day of the week (0 is Monday) and minutes since midnight in a time zone. */
export const wallClock = (moment: Date, timezone: string) => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: timezone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(moment).map(({ type, value }) => [type, value]),
  )
  return { day: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(parts.weekday), minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

/** The entry that starts next, and in how many days. */
export const nextStart = (entries: Entry[], timezone: string, now: Date): { entry: Entry; inDays: number } | null => {
  const { day, minutes } = wallClock(now, timezone)
  const starts = entries
    .filter((entry) => entry.enabled)
    .flatMap((entry) =>
      entry.days.map((weekday) => {
        const inDays = (weekday - day + 7) % 7
        return { entry, inDays: inDays === 0 && minutesOf(entry.time) <= minutes ? 7 : inDays }
      }),
    )
  return starts.sort((a, b) => a.inDays - b.inDays || minutesOf(a.entry.time) - minutesOf(b.entry.time))[0] ?? null
}
