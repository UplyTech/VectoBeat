import crypto from "node:crypto"
import { type NextRequest } from "next/server"
import { verifyUserApiKey } from "./db"

/**
 * Compares a presented token with the configured secrets in constant time per
 * secret (SHA-256 digests have equal length, so timingSafeEqual applies) and
 * checks every secret, so neither the content nor the position of a match
 * shows in the response time.
 */
/** The token of an `Authorization: Bearer <token>` header, or "" when there is none. */
export const bearerTokenFrom = (header: string | null | undefined) => {
  const match = /^Bearer\s+(.+)$/i.exec((header ?? "").trim())
  return match ? match[1].trim() : ""
}

export const matchesSecret = (token: string, secrets: string[]) => {
  if (!token) return false
  const presented = crypto.createHash("sha256").update(token).digest()
  let matched = false
  for (const secret of secrets) {
    if (!secret) continue
    const expected = crypto.createHash("sha256").update(secret).digest()
    if (crypto.timingSafeEqual(presented, expected)) matched = true
  }
  return matched
}

const DEFAULT_HEADER_KEYS = [
  "authorization",
  "x-api-key",
  "x-status-api-key",
  "x-bot-status-api-key",
  "x-server-settings-key",
  "x-analytics-key",
  "x-control-panel-key",
  "x-queue-telemetry-key",
  "x-success-pod-key",
  "x-automation-key",
  "x-queue-sync-key",
]

const DEFAULT_QUERY_KEYS = ["token", "key", "api_key"]

const isProduction = () => process.env.NODE_ENV === "production"

/**
 * Local switches that turn API authentication off. They are ignored in
 * production, so a stray variable in a deployed environment cannot open the API.
 * Evaluated on every call so tests can flip NODE_ENV.
 */
export const apiAuthBypassEnabled = () =>
  !isProduction() &&
  (process.env.DISABLE_API_AUTH === "1" ||
    process.env.ALLOW_UNAUTHENTICATED === "1" ||
    process.env.SKIP_API_AUTH === "1")

export const normalizeToken = (token?: string | null): string => {
  if (!token) return ""

  let trimmed = token.trim()

  while (trimmed.startsWith('"') || trimmed.startsWith("'")) {
    trimmed = trimmed.slice(1)
  }
  while (trimmed.endsWith('"') || trimmed.endsWith("'")) {
    trimmed = trimmed.slice(0, -1)
  }

  return trimmed.trim()
}

export const expandSecrets = (...values: Array<string | null | undefined>) =>
  values
    .filter((value): value is string => typeof value === "string")
    .flatMap((value) => value.split(","))
    .map((value) => normalizeToken(value))
    .filter(Boolean)

// Host and X-Forwarded-For are set by the client (or passed through by a proxy),
// and Next.js route handlers expose no socket address to check against. This is
// therefore only a convenience for local development and is never consulted in
// production (see authorizeRequest).
const isLocalRequest = (request: NextRequest) => {
  const host = (request.headers.get("host") || "").toLowerCase()
  if (host.includes("localhost") || host.startsWith("127.0.0.1") || host.startsWith("[::1]") || host.startsWith("::1")) {
    return true
  }
  const forwarded = request.headers.get("x-forwarded-for") || ""
  const forwardedIp = forwarded.split(",")[0]?.trim()
  return forwardedIp === "127.0.0.1" || forwardedIp === "::1"
}

export const extractToken = (
  request: NextRequest,
  options?: { headerKeys?: string[]; queryKeys?: string[] },
): string | null => {
  const headerKeys = options?.headerKeys ?? DEFAULT_HEADER_KEYS
  const queryKeys = options?.queryKeys ?? DEFAULT_QUERY_KEYS

  const authHeader = request.headers.get("authorization")
  if (authHeader) {
    const normalized = authHeader.trim()
    const parts = normalized.split(/\s+/)
    if (parts.length === 2 && /^bearer$/i.test(parts[0])) {
      return parts[1]
    }
    if (/^bearer/i.test(normalized)) {
      return normalized.slice(6).trim()
    }
  }

  for (const headerKey of headerKeys) {
    const value = request.headers.get(headerKey)
    if (value && value.trim()) {
      return value.trim()
    }
  }

  for (const queryKey of queryKeys) {
    const value = request.nextUrl.searchParams.get(queryKey)
    if (value && value.trim()) {
      return value.trim()
    }
  }

  return null
}

export const authorizeRequest = (
  request: NextRequest,
  allowedSecrets: string[],
  options?: {
    allowLocalhost?: boolean
    headerKeys?: string[]
    queryKeys?: string[]
    // A user's personal API key, bound to the discordId the request names.
    // Off by default: service routes (bot, internal broadcasts) must not open
    // to user keys, and routes that skip their guild check once a key matched
    // would trust the key for every guild. No route enables it today; user
    // keys are accepted for the user's own data by verifyRequestForUser.
    allowUserApiKey?: boolean
  },
) => {
  if (apiAuthBypassEnabled()) {
    return true
  }

  if (options?.allowLocalhost && !isProduction() && isLocalRequest(request)) {
    return true
  }

  // No configured key means nobody can call the endpoint, not everybody.
  if (!allowedSecrets.length) {
    return false
  }

  const token = normalizeToken(extractToken(request, options))
  if (!token) return false
  if (matchesSecret(token, allowedSecrets)) return true

  if (!options?.allowUserApiKey) return false

  // User-scoped API key, only for routes that opted in.
  const discordId =
    request.headers.get("x-discord-id")?.trim() ||
    request.nextUrl.searchParams.get("discordId")?.trim() ||
    request.nextUrl.searchParams.get("userId")?.trim() ||
    null
  if (discordId && verifyUserApiKey(token, discordId)) {
    return true
  }

  return false
}
