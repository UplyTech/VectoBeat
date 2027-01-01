import { SETTINGS, type Setting } from "./catalog-entries"

export { SETTING_AREAS, SETTINGS, AREA_WORDS } from "./catalog-entries"
export type { SettingArea, Reader, SettingType, Setting } from "./catalog-entries"
export { FIXED_REASONS, FIXED } from "./catalog-fixed"
export type { FixedReason, Fixed } from "./catalog-fixed"

// ------------------------------------------------------------------ looking up and checking
const BY_KEY = new Map(SETTINGS.map((entry) => [entry.key, entry]))

export const settingOf = (key: unknown): Setting | null => (typeof key === "string" ? BY_KEY.get(key) ?? null : null)
export const BOT_KEYS = SETTINGS.filter((entry) => entry.readBy.includes("bot")).map((entry) => entry.key)

export const LONGEST_VALUE = 8000
const INTENTS = ["BOT_MESSAGE_CONTENT", "BOT_INTENTS_MEMBERS", "BOT_PRESENCES"]

/** A value from the .env the way the code has read it so far. "yes" has never switched on payments. */
export const fromEnv = (entry: Setting, raw: string) => {
  const value = raw.trim()
  if (entry.type !== "switch") return value
  const words = INTENTS.includes(entry.key) ? ["true", "1", "yes", "on"] : ["true", "1"]
  return String(words.includes(value.toLowerCase()))
}

const isAddress = (entry: Setting, value: string) => {
  try {
    const url = new URL(value)
    // The key of a Sentry DSN stands where a user name would be.
    const isDsn = entry.key.startsWith("SENTRY_DSN")
    if (url.password || (url.username && !isDsn) || url.hash) return false
    return url.protocol === "https:" || (url.protocol === "http:" && Boolean(entry.ownNetwork) && !url.hostname.includes("."))
  } catch {
    return false
  }
}

const isNodeList = (value: string) => {
  try {
    const list: unknown = JSON.parse(value)
    return Array.isArray(list) && list.length > 0 && list.every((node) => node && typeof node === "object" && typeof node.host === "string" && node.host && typeof node.password === "string" && node.password && (node.port === undefined || Number.isInteger(Number(node.port))))
  } catch {
    return false
  }
}

export type Problem = "too_long" | "characters" | "number" | "url" | "email" | "choice" | "date" | "json" | "form"

/** What is wrong with a value, or null. Also runs in the browser, before anything is sent. */
export const problemOf = (entry: Setting, value: string): Problem | null => {
  if (value.length > (entry.type === "text" && entry.max ? entry.max : LONGEST_VALUE)) return "too_long"
  // A line break would become a second variable for the bot and a second header in a mail.
  if (/[\u0000-\u0008\u000b-\u001f\u007f]/.test(entry.type === "json" ? value.replaceAll("\r", "") : value) || (entry.type !== "json" && /[\n\t]/.test(value))) return "characters"
  switch (entry.type) {
    case "switch":
      return value === "true" || value === "false" ? null : "choice"
    case "choice":
      return entry.options?.includes(value) ? null : "choice"
    case "number": {
      const number = Number(value)
      return /^\d+(\.\d+)?$/.test(value) && number >= (entry.min ?? 0) && number <= (entry.max ?? Infinity) && (Number.isInteger(number) || ["CROSSFADE_FLOOR_VOLUME", "TEAM_MONTHLY_COSTS"].includes(entry.key)) ? null : "number"
    }
    case "url":
      return isAddress(entry, value) ? null : "url"
    case "email":
      return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(value) && value.length <= 254 ? null : "email"
    case "date":
      return /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(new Date(value).getTime()) ? null : "date"
    case "json":
      return isNodeList(value) ? null : "json"
    default:
      return !entry.pattern || new RegExp(`^(?:${entry.pattern.source})$`, entry.pattern.flags).test(value) ? null : "form"
  }
}

/** The end of a secret, to tell two apart. Short ones show less, a list of servers shows nothing. */
export const tailOf = (entry: Setting, value: string) => (entry.type === "json" || value.length < 12 ? "" : value.slice(value.length < 20 ? -2 : -4))

const addressNow = (values: Record<string, string>, key: string) => values[key] || BY_KEY.get(key)?.standard || ""

/** Secrets whose address changes without the secret being entered again. Otherwise a new address could collect the old password. */
export const secretsToRenew = (now: Record<string, string>, next: Record<string, string>, entered: ReadonlySet<string>) =>
  SETTINGS.filter((entry) => entry.goesTo && now[entry.key] && next[entry.key] && !entered.has(entry.key) && entry.goesTo.some((address) => addressNow(now, address) !== addressNow(next, address))).map((entry) => entry.key)
