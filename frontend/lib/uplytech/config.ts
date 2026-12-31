import { isMembershipTier, type MembershipTier } from "../memberships"
import { settingsEnv, snapshot } from "../settings"

/**
 * The connection to the UplyTech API, from the environment (docs/uplytech-api.md).
 * Without UPLYTECH_ENABLED=true and a usable address everything here is off,
 * and VectoBeat works on its own data alone.
 */
export type Env = Record<string, string | undefined>
export type PlanSource = "licenses" | "entitlements"
export type UplytechConfig = {
  apiUrl: string
  apiKey: string | null
  /** Where plans given out centrally are read. Null: not read at all. */
  plans: PlanSource | null
  /** Names of plans over there that are called differently here. */
  tierMap: Record<string, MembershipTier>
  webhookSecrets: string[]
  /** Who may use /api/central/v1. Null: nobody. */
  central: { issuer: string; audience: string; jwksUrl: string } | null
  accountLink: boolean
  accountUrl: string | null
  /** Where events go. Null: none are kept or sent. */
  eventsPath: string | null
  /** Read the company data over there and fill in what is still open here. */
  companyData: boolean
  /** Let UplyTech decide whether plans are sold, as long as PAYMENTS_ENABLED is empty. */
  sales: boolean
}

export const PRODUCT = "vectobeat"
const yes = (value: string | undefined) => ["true", "1"].includes(value?.trim().toLowerCase() ?? "")

/** https, or http to a host inside the own network or while developing. Never with a password in it. */
const address = (value: string | undefined, env: Env): string | null => {
  try {
    const url = new URL(value?.trim() ?? "")
    if (url.username || url.password || url.search || url.hash) return null
    const inside = !url.hostname.includes(".") || env.NODE_ENV !== "production"
    if (url.protocol !== "https:" && !(url.protocol === "http:" && inside)) return null
    return url.toString().replace(/\/+$/, "")
  } catch {
    return null
  }
}

const tierMap = (value: string | undefined) =>
  Object.fromEntries(
    (value ?? "").split(",").flatMap((pair) => {
      const [theirs, ours] = pair.split(":").map((part) => part?.trim().toLowerCase())
      return theirs && isMembershipTier(ours) ? [[theirs, ours]] : []
    }),
  ) as Record<string, MembershipTier>

const planSource = (value: string | undefined): PlanSource | null => {
  const wanted = value?.trim().toLowerCase() || "licenses"
  return wanted === "licenses" || wanted === "entitlements" ? wanted : null
}

/**
 * Whoever provides the keys gets into /api/central/v1. While the address of the API can be changed in
 * the Control Panel, the address of the keys has to be in the .env.
 */
const keysFollowApi = () => snapshot().mode === "env"

export const uplytech = (env: Env = settingsEnv()): UplytechConfig | null => {
  if (!yes(env.UPLYTECH_ENABLED)) return null
  const apiUrl = address(env.UPLYTECH_API_URL, env)
  if (!apiUrl) return null
  const apiKey = env.UPLYTECH_API_KEY?.trim() || null
  const jwksUrl = env.UPLYTECH_JWKS_URL?.trim() ? address(env.UPLYTECH_JWKS_URL, env) : keysFollowApi() ? `${apiUrl}/.well-known/jwks.json` : null
  const eventsPath = env.UPLYTECH_EVENTS_PATH?.trim() ?? ""
  return {
    apiUrl,
    apiKey,
    plans: apiKey ? planSource(env.UPLYTECH_PLANS) : null,
    tierMap: tierMap(env.UPLYTECH_TIER_MAP),
    webhookSecrets: (env.UPLYTECH_WEBHOOK_SECRET ?? "").split(",").map((secret) => secret.trim()).filter((secret) => secret.length >= 16),
    central: yes(env.UPLYTECH_CENTRAL_ACCESS) && jwksUrl ? { issuer: env.UPLYTECH_ASSERTION_ISSUER?.trim() || apiUrl, audience: env.UPLYTECH_ASSERTION_AUDIENCE?.trim() || `svc:${PRODUCT}`, jwksUrl } : null,
    accountLink: Boolean(apiKey) && yes(env.UPLYTECH_ACCOUNT_LINK),
    accountUrl: address(env.UPLYTECH_ACCOUNT_URL, env),
    // Only a path: the key must not travel to another host.
    eventsPath: apiKey && /^\/(?!\/)[\w\-/.:]+$/.test(eventsPath) ? eventsPath : null,
    companyData: yes(env.UPLYTECH_COMPANY_DATA),
    sales: yes(env.UPLYTECH_SALES),
  }
}

/** Names of variables that are missing or cannot be used. Never a value. */
export const setupOf = (env: Env = settingsEnv()) => {
  const wrong = (name: string, fine: boolean) => (env[name]?.trim() && !fine ? [name] : [])
  const config = uplytech(env)
  return {
    on: Boolean(config),
    switchedOn: yes(env.UPLYTECH_ENABLED),
    missing: [
      ...(config && yes(env.UPLYTECH_CENTRAL_ACCESS) && !config.central && !env.UPLYTECH_JWKS_URL?.trim() ? ["UPLYTECH_JWKS_URL"] : []),
      ...(yes(env.UPLYTECH_ENABLED) ? [] : ["UPLYTECH_ENABLED"]),
      ...(env.UPLYTECH_API_URL?.trim() ? [] : ["UPLYTECH_API_URL"]),
      ...(env.UPLYTECH_API_KEY?.trim() ? [] : ["UPLYTECH_API_KEY"]),
    ],
    wrong: [
      ...wrong("UPLYTECH_API_URL", Boolean(address(env.UPLYTECH_API_URL, env))),
      ...wrong("UPLYTECH_JWKS_URL", Boolean(address(env.UPLYTECH_JWKS_URL, env))),
      ...wrong("UPLYTECH_ACCOUNT_URL", Boolean(address(env.UPLYTECH_ACCOUNT_URL, env))),
      ...(config ? wrong("UPLYTECH_WEBHOOK_SECRET", config.webhookSecrets.length > 0) : []),
      ...(config?.apiKey ? wrong("UPLYTECH_EVENTS_PATH", Boolean(config.eventsPath)) : []),
    ],
  }
}
