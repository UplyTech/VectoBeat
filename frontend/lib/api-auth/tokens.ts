/** Reads and compares keys. */
import crypto from "node:crypto"
import type { NextRequest } from "next/server"

/**
 * Compares a presented token with the configured secrets in constant time per
 * secret (digests have equal length, so timingSafeEqual applies, and their key
 * is made by chance at every start, so they are good for nothing else) and
 * checks every secret, so neither the content nor the position of a match
 * shows in the response time.
 */
const KEY = crypto.randomBytes(32)
const digest = (value: string) => crypto.createHmac("sha256", KEY).update(value).digest()

/** The token of an `Authorization: Bearer <token>` header, or "" when there is none. */
export const bearerTokenFrom = (header: string | null | undefined) => {
  const match = /^Bearer\s+(.+)$/i.exec((header ?? "").trim())
  return match ? match[1].trim() : ""
}

export const matchesSecret = (token: string, secrets: string[]) => {
  if (!token) return false
  const presented = digest(token)
  let matched = false
  for (const secret of secrets) {
    if (!secret) continue
    const expected = digest(secret)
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
