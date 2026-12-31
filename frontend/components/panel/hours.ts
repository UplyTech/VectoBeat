const WINDOW = /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/
const DAY = 24 * 60
const shift = (time: string, by: number) => {
  const [hours, minutes] = time.split(":").map(Number)
  const total = (((hours * 60 + minutes + by) % DAY) + DAY) % DAY
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`
}

/** Minutes the clock of this device is ahead of UTC. */
export const aheadOfUtc = () => -new Date().getTimezoneOffset()

/** "23:30-06:00" in UTC as two times on the viewer's clock, or null without a valid window. */
export const fromUtcWindow = (stored: string, ahead: number): [string, string] | null => {
  if (!WINDOW.test(stored)) return null
  const [from, to] = stored.split("-")
  return [shift(from, ahead), shift(to, ahead)]
}

export const toUtcWindow = (from: string, to: string, ahead: number) => `${shift(from, -ahead)}-${shift(to, -ahead)}`
