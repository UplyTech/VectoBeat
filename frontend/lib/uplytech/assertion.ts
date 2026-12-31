import { createHash, createPublicKey, verify, type KeyObject } from "node:crypto"
import type { UplytechConfig } from "./config"
import type { Store } from "./store"

/**
 * The pass with which the UplyTech API uses /api/central/v1: a JWT signed with ES256,
 * good for one request within a minute. The algorithm is fixed, the key comes only
 * from the configured address, and nothing in the header can change either.
 */
export const LONGEST_SECONDS = 60
export const SKEW_SECONDS = 5
const KEYS_FRESH_MS = 3_600_000
const KEYS_KEPT_MS = 24 * 3_600_000
const ASK_AGAIN_MS = 60_000

/** The reason goes into the log, never to the caller. */
export class AssertionRefused extends Error {
  constructor(readonly reason: string, readonly status = 401) {
    super(reason)
  }
}
export type Caller = { sub: string; scopes: ReadonlySet<string>; guild: string | null }

type KeyDeps = { fetcher?: typeof fetch; now?: () => number }
type Json = any

const readKeys = (body: Json) => {
  const keys = new Map<string, KeyObject>()
  for (const jwk of Array.isArray(body?.keys) ? body.keys.slice(0, 20) : []) {
    if (typeof jwk?.kid !== "string" || jwk.kty !== "EC" || jwk.crv !== "P-256" || (jwk.alg ?? "ES256") !== "ES256" || (jwk.use ?? "sig") !== "sig") continue
    try {
      keys.set(jwk.kid, createPublicKey({ key: { kty: "EC", crv: "P-256", x: jwk.x, y: jwk.y }, format: "jwk" }))
    } catch {
      // An unusable key is no key.
    }
  }
  return keys
}

/** Public keys by their ID, kept for an hour. An unknown ID asks again, at most once a minute. */
export const createKeySource = (url: string, { fetcher = fetch, now = Date.now }: KeyDeps = {}) => {
  let keys = new Map<string, KeyObject>()
  let loadedAt = 0
  let askedAt = 0
  let running: Promise<void> | null = null
  const load = () =>
    (running ??= (async () => {
      askedAt = now()
      try {
        const response = await fetcher(url, { headers: { Accept: "application/json" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3000) })
        if (!response.ok) return
        const found = readKeys(await response.json())
        if (!found.size) return
        keys = found
        loadedAt = now()
      } catch {
        // The keys from before count for a day.
      }
    })().finally(() => {
      running = null
    }))
  return async (kid: string): Promise<KeyObject | null> => {
    const old = now() - loadedAt >= KEYS_FRESH_MS
    if ((old || !keys.has(kid)) && (running || !askedAt || now() - askedAt >= ASK_AGAIN_MS)) await load()
    return loadedAt && now() - loadedAt < KEYS_KEPT_MS ? (keys.get(kid) ?? null) : null
  }
}
export type KeySource = ReturnType<typeof createKeySource>

const part = (text: string): Json => {
  try {
    const value = JSON.parse(Buffer.from(text, "base64url").toString("utf8"))
    if (value && typeof value === "object" && !Array.isArray(value)) return value
  } catch {
    // refused below
  }
  throw new AssertionRefused("not_json")
}

type Request = { authorization: string | null; method: string; path: string }
type Deps = { config: NonNullable<UplytechConfig["central"]>; keys: KeySource; store: Store; now?: () => number }

export const checkAssertion = async (request: Request, { config, keys, store, now = Date.now }: Deps): Promise<Caller> => {
  const refuse = (reason: string): never => {
    throw new AssertionRefused(reason)
  }
  const token = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(request.authorization ?? "")?.[1] ?? refuse("no_token")
  if (token.length > 4096) refuse("too_long")
  const [head, body, signed] = token.split(".")
  const header = part(head)
  if (header.alg !== "ES256") refuse("alg")
  if ("crit" in header || (header.typ !== undefined && String(header.typ).toUpperCase() !== "JWT")) refuse("header")
  if (typeof header.kid !== "string" || !header.kid || header.kid.length > 100) refuse("kid")
  const key = (await keys(header.kid)) ?? refuse("unknown_key")
  const signature = Buffer.from(signed, "base64url")
  if (signature.length !== 64 || !verify("sha256", Buffer.from(`${head}.${body}`), { key, dsaEncoding: "ieee-p1363" }, signature)) refuse("signature")

  const claims = part(body)
  const seconds = now() / 1000
  if (claims.iss !== config.issuer) refuse("iss")
  if (claims.aud !== config.audience) refuse("aud")
  if (!Number.isFinite(claims.iat) || !Number.isFinite(claims.exp)) refuse("times")
  if (claims.iat > seconds + SKEW_SECONDS || (claims.nbf !== undefined && !(claims.nbf <= seconds + SKEW_SECONDS))) refuse("too_early")
  if (claims.exp <= seconds - SKEW_SECONDS) refuse("expired")
  if (claims.exp <= claims.iat || claims.exp - claims.iat > LONGEST_SECONDS) refuse("too_long_valid")
  if (claims.htm !== request.method || claims.htu !== request.path) refuse("other_request")
  // Short enough for the log: team_audit.actor_id has 32 characters and "uplytech:" comes first.
  if (typeof claims.sub !== "string" || !/^[\w.-]{1,23}$/.test(claims.sub)) refuse("sub")
  if (!Array.isArray(claims.scopes) || !claims.scopes.every((scope: unknown) => typeof scope === "string")) refuse("scopes")
  if (claims.guild != null && !/^\d{5,20}$/.test(String(claims.guild))) refuse("guild")
  if (typeof claims.jti !== "string" || !/^[\w.-]{8,128}$/.test(claims.jti)) refuse("jti")

  // Last of all, so that only valid passes are used up.
  let first: boolean
  try {
    first = await store.once(`jti:${createHash("sha256").update(claims.jti).digest("hex")}`, Math.ceil(claims.exp - seconds) + 2 * SKEW_SECONDS)
  } catch {
    // Without a memory a pass could be used twice.
    throw new AssertionRefused("no_memory", 503)
  }
  if (!first) refuse("used_before")
  return { sub: claims.sub, scopes: new Set(claims.scopes as string[]), guild: claims.guild == null ? null : String(claims.guild) }
}
