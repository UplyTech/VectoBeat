const STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
]

/** "vor 12 Minuten" */
export const ago = (iso: string, locale: string, now = Date.now()) => {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000))
  const [unit, size] = STEPS.find(([, length]) => seconds >= length) ?? ["second", 1]
  return new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(unit === "second" ? 0 : -Math.floor(seconds / size), unit)
}

/** Names of the days, Monday first. */
export const weekdays = (locale: string, weekday: "short" | "long") =>
  Array.from({ length: 7 }, (_, day) => new Date(Date.UTC(2024, 0, 1 + day)).toLocaleDateString(locale, { weekday, timeZone: "UTC" }))

/** "41 Stunden", or minutes for less than two hours. */
export const spell = (ms: number, locale: string) => {
  const hours = ms / 3_600_000
  return new Intl.NumberFormat(locale, { style: "unit", unit: hours < 2 ? "minute" : "hour", unitDisplay: "long", maximumFractionDigits: 0 }).format(hours < 2 ? hours * 60 : hours)
}
