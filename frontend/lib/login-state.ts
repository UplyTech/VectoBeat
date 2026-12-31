import { createHash, randomBytes } from "node:crypto"

/**
 * Ties the way back from Discord to the browser that set out. The secret (PKCE verifier) stays in an
 * HttpOnly cookie, the address only carries its hash. Without this check a link with somebody else's
 * code would sign a visitor in to that person's account.
 */
export const VERIFIER_COOKIE = "discord_pkce_verifier"
/** Long enough for a password, a second factor and reading what the bot asks for. */
export const VERIFIER_SECONDS = 15 * 60
/** Logins may be open in several tabs. The newest one comes first. */
const TABS = 4

export type LoginState = {
  /** Hash of the verifier in the cookie. */
  n?: string
  /** Address Discord returns to. */
  r?: string
  /** Where the person wants to go afterwards. */
  u?: string
}

export const newVerifier = () => randomBytes(64).toString("base64url")
export const challengeOf = (verifier: string) => createHash("sha256").update(verifier).digest("base64url")
export const withVerifier = (cookie: string | undefined, verifier: string) => [verifier, ...(cookie ?? "").split(".").filter(Boolean)].slice(0, TABS).join(".")
export const verifierFor = (cookie: string | undefined, state: LoginState | null) =>
  (state?.n && (cookie ?? "").split(".").find((own) => own && challengeOf(own) === state.n)) || null

export const encodeState = (state: LoginState) => Buffer.from(JSON.stringify(state), "utf8").toString("base64url")
export const decodeState = (value: string | null): LoginState | null => {
  if (!value) return null
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"))
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as LoginState) : null
  } catch {
    return null
  }
}
