import { NextRequest } from "next/server"
import { validateSessionHash, resolveSessionState, getStoredUserProfile, saveUserGuilds, verifyUserApiKey, type StoredUserProfile } from "./db"
import { withCurrentGuilds } from "./guild-rights"
import { hashSessionToken } from "./session"
import { resolveClientIp, resolveClientLocation } from "./request-metadata"
import { apiAuthBypassEnabled } from "./api-auth"

// Same switches as the API key check; never active in production.
export const authBypassEnabled = () => apiAuthBypassEnabled()

// Values a browser sends when it has no stored token (R6-3: logins no
// longer hand the token to the page); the HttpOnly cookie applies then.
const EMPTY_BEARER_VALUES = new Set(["", "null", "undefined"])

export const extractBearerToken = (request: NextRequest) => {
  const header = request.headers.get("authorization")
  if (header === "Bearer" || header?.startsWith("Bearer ")) {
    const value = header.substring(6).trim()
    if (!EMPTY_BEARER_VALUES.has(value)) {
      return value
    }
  }

  const cookieToken = request.cookies.get("discord_token")?.value
  if (cookieToken) {
    return cookieToken
  }

  return null
}

type VerifyDeps = {
  /** Boolean session check (tests); true counts as an active session. */
  validate?: typeof validateSessionHash
  resolveState?: typeof resolveSessionState
  loadProfile?: (_discordId: string) => Promise<StoredUserProfile | null>
}

type VerifyOptions = {
  /**
   * Accept a session whose 2FA challenge is still open. Only the challenge
   * itself and the session check that sends the browser there set this.
   */
  allowTwoFactorPending?: boolean
  /** How old the list of servers may be, in milliseconds. Five minutes if not given. */
  guildsNotOlderThan?: number
}

export type VerifyResult = {
  valid: boolean
  token: string | null
  sessionHash: string | null
  user: StoredUserProfile | null
  /** The session exists, but its 2FA challenge has not been passed yet. */
  twoFactorPending?: boolean
}

const refused = (twoFactorPending = false): VerifyResult => ({
  valid: false,
  token: null,
  sessionHash: null,
  user: null,
  twoFactorPending,
})

export const verifyRequestForUser = async (
  request: NextRequest,
  discordId: string,
  deps: VerifyDeps = {},
  options: VerifyOptions = {},
): Promise<VerifyResult> => {
  if (authBypassEnabled()) {
    const profile = await (deps.loadProfile ?? getStoredUserProfile)(discordId).catch(() => null)
    return { valid: true, token: null, sessionHash: null, user: profile, twoFactorPending: false }
  }
  const validate = deps.validate
  const resolveState: typeof resolveSessionState =
    deps.resolveState ??
    (validate ? async (...args) => ((await validate(...args)) ? "active" : null) : resolveSessionState)
  const loadProfile = deps.loadProfile ?? getStoredUserProfile
  const token = extractBearerToken(request)
  if (!token) {
    return refused()
  }

  if (verifyUserApiKey(token, discordId)) {
    const profile = await loadProfile(discordId)
    return { valid: true, token, sessionHash: null, user: profile, twoFactorPending: false }
  }

  const sessionHash = hashSessionToken(token)

  // Resolve session metadata
  const ipAddress = resolveClientIp(request)
  const userAgent = request.headers.get("user-agent")
  const location = resolveClientLocation(request)

  const state = await resolveState(discordId, sessionHash, { ipAddress, userAgent, location })
  if (!state) {
    return refused()
  }
  // 2FA is enforced here: after the Discord login a session of an account
  // with 2FA stays pending until /api/account/security/challenge accepts a code.
  if (state === "pending" && !options.allowTwoFactorPending) {
    return refused(true)
  }

  const stored = await loadProfile(discordId)
  // Rights on servers come from Discord and can end at any time. Without an answer of a sign-in nobody is let in.
  const profile = stored?.guildsAt === undefined || state === "pending" ? stored : await withCurrentGuilds(stored, token, { save: saveUserGuilds }, options.guildsNotOlderThan)
  if (stored && !profile) return refused()
  return {
    valid: true,
    token,
    sessionHash,
    user: profile,
    twoFactorPending: state === "pending",
  }
}
