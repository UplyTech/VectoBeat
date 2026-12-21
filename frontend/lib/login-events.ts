import type { NextRequest } from "next/server"
import { resolveRateLimitIp } from "./client-ip"
import { listLoginEventsFor, recordLoginEvent } from "./db"
import { truncateIp } from "./ip-truncate"

export { truncateIp }

/**
 * Sign-in history (review M9, owner decision 19.11.2026). One row per
 * completed sign-in: after the 2FA challenge, or right after the Discord login
 * when 2FA is off. Stored data is cut down on write:
 * - IP: IPv4 with the last octet 0, IPv6 to its /48 prefix,
 * - place: country and city only, from the Cloudflare headers,
 * - user agent: browser family with major version and operating system.
 * Readers: the user (own rows) and UplyTech staff (each read is audited).
 * Server admins of a guild never see them. Deleted after 90 days
 * (RETENTION.loginEventDays).
 */

type HeaderSource = { get: (_name: string) => string | null }

const headerValue = (headers: HeaderSource, name: string) => {
  const value = headers.get(name)?.trim()
  return value && value !== "undefined" && value !== "null" ? value : null
}

/** Country (ISO code) and city from Cloudflare; never region, postcode or coordinates. */
export const loginLocation = (headers: HeaderSource): string | null => {
  const rawCountry = headerValue(headers, "cf-ipcountry")?.toUpperCase() ?? null
  // XX: unknown, T1: Tor exit; neither names a country.
  const country = rawCountry && /^[A-Z]{2}$/.test(rawCountry) && rawCountry !== "XX" && rawCountry !== "T1" ? rawCountry : null
  const rawCity = headerValue(headers, "cf-ipcity")
  const city = rawCity ? rawCity.replace(/[^\p{L}\p{M} .'-]/gu, "").trim().slice(0, 60) || null : null
  if (city && country) return `${city}, ${country}`
  return country ?? null
}

const BROWSERS: Array<[RegExp, string]> = [
  [/Edg(?:e|A|iOS)?\/(\d+)/, "Edge"],
  [/OPR\/(\d+)/, "Opera"],
  [/SamsungBrowser\/(\d+)/, "Samsung Internet"],
  [/Firefox\/(\d+)/, "Firefox"],
  [/FxiOS\/(\d+)/, "Firefox"],
  [/CriOS\/(\d+)/, "Chrome"],
  [/Chrome\/(\d+)/, "Chrome"],
  [/Version\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari\//, "Safari"],
]

const SYSTEMS: Array<[RegExp, string]> = [
  [/Windows NT/, "Windows"],
  [/iPhone|iPad|iPod/, "iOS"],
  [/Android/, "Android"],
  [/CrOS/, "ChromeOS"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux/, "Linux"],
]

/** Browser family with major version and OS, e.g. "Firefox 132 on Windows"; no build numbers or device models. */
export const shortenUserAgent = (raw: string | null | undefined): string | null => {
  const ua = raw?.trim()
  if (!ua) return null
  let browser: string | null = null
  for (const [pattern, name] of BROWSERS) {
    const match = ua.match(pattern)
    if (match) {
      browser = `${name} ${match[1]}`
      break
    }
  }
  const system = SYSTEMS.find(([pattern]) => pattern.test(ua))?.[1] ?? null
  if (browser && system) return `${browser} on ${system}`
  if (browser) return browser
  // Tools and bots: first product token without its version, e.g. "curl".
  const product = ua.match(/^([A-Za-z][A-Za-z0-9._-]{0,30})/)?.[1] ?? null
  return system ? `${product ?? "Browser"} on ${system}` : product
}

export const loginEventData = (headers: HeaderSource) => ({
  ipAddress: truncateIp(resolveRateLimitIp(headers)),
  location: loginLocation(headers),
  userAgent: shortenUserAgent(headers.get("user-agent")),
})

/** Writes one sign-in row; a failure never blocks the login (logged in db.ts without the data). */
export const recordUserLogin = async (request: NextRequest, discordId: string, sessionId: string | null = null) => {
  await recordLoginEvent({ discordId, sessionId, ...loginEventData(request.headers) })
}

export type LoginEventView = {
  id: string
  createdAt: string
  ipAddress: string | null
  location: string | null
  userAgent: string | null
}

export const loginEventsFor = async (discordId: string, limit = 50): Promise<LoginEventView[]> => {
  const rows = await listLoginEventsFor(discordId, limit)
  return rows.map((row) => ({
    id: row.id,
    createdAt: row.createdAt.toISOString(),
    ipAddress: row.ipAddress ?? null,
    location: row.location ?? null,
    userAgent: row.userAgent ?? null,
  }))
}
