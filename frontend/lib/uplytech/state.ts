import { teamDb, type Db } from "../team/tickets"
import { askUplytech, breaker, UplytechError, type ClientDeps, type Trouble } from "./client"
import { companyState, refreshCompany } from "./company"
import { PRODUCT, setupOf, uplytech, type Env } from "./config"
import { waitingEvents } from "./events"
import { hasNoEnd, isGrant } from "./grant-id"
import { OWN_PLAN_STATUSES } from "./grants"
import { centralPlans } from "./plans"
import { NOTES, sharedStore, type Note, type Store } from "./store"
import { settingsEnv } from "../settings"

/** For the page of the team: what is switched on, when it last worked and what UplyTech decides. Never a secret. */
export const PARTS = ["plans", "webhook", "central", "accounts", "events", "company", "sales"] as const
export type Part = (typeof PARTS)[number]
type NoteEntry = { at: string; detail: string }
type Deps = { env?: Env; db?: Db; store?: Store; plans?: Pick<typeof centralPlans, "held"> }
const SHOWN = 200

export const readUplytech = async ({ env = settingsEnv(), db = teamDb(), store = sharedStore, plans = centralPlans }: Deps = {}) => {
  const config = uplytech(env)
  const parts: Record<Part, boolean> = {
    plans: Boolean(config?.plans),
    webhook: Boolean(config?.webhookSecrets.length),
    central: Boolean(config?.central),
    accounts: Boolean(config?.accountLink),
    events: Boolean(config?.eventsPath),
    company: Boolean(config?.companyData),
    sales: Boolean(config?.sales),
  }
  const [notes, held, grants, waiting]: [Record<string, string>, Awaited<ReturnType<typeof plans.held>>, Db[], number] = await Promise.all([
    store.all(NOTES),
    parts.plans ? plans.held() : [],
    db.subscription.findMany({ where: { id: { startsWith: "uplytech_" }, status: "active" }, orderBy: { currentPeriodEnd: "asc" }, take: SHOWN }),
    parts.events ? waitingEvents(db) : 0,
  ])
  const own: Db[] = held.length ? await db.subscription.findMany({ where: { guildId: { in: held.map((entry) => entry.guildId) }, status: { in: OWN_PLAN_STATUSES } } }) : []
  const ownDays: Db[] = held.length ? await db.proDay.findMany({ where: { guildId: { in: held.map((entry) => entry.guildId) }, startsAt: { lte: new Date() }, endsAt: { gt: new Date() } } }) : []
  const overruled = new Set([...own, ...ownDays].map((row) => row.guildId as string))
  const last = (what: Note): NoteEntry | null => (notes[what] ? (JSON.parse(notes[what]) as NoteEntry) : null)
  const ownSales = env.PAYMENTS_ENABLED?.trim().toLowerCase()
  return {
    ...setupOf(env),
    host: config ? new URL(config.apiUrl).host : null,
    paused: breaker.paused(),
    parts,
    last: { ok: last("ok"), trouble: last("trouble"), webhook: last("webhook"), central: last("central"), event: last("event"), planName: last("plan-name") },
    /** Licences from over there, and whether they count here. */
    licenses: held.slice(0, SHOWN).map((entry) => ({ ...entry, used: !overruled.has(entry.guildId) })),
    grants: grants.filter((row) => isGrant(row.id)).map((row) => ({ guildId: row.guildId as string, name: (row.guildName as string | null) ?? null, tier: row.tier as string, until: hasNoEnd(row.currentPeriodEnd) ? null : new Date(row.currentPeriodEnd).toISOString() })),
    waiting,
    company: companyState(env),
    /** Null: nothing is set here, so UplyTech may decide. */
    ownSales: ownSales ? ownSales === "true" || ownSales === "1" : null,
  }
}
export type UplytechState = Awaited<ReturnType<typeof readUplytech>>

export type Check = { what: "api" | "plans" | "keys" | "company"; result: "ok" | Trouble }

/** Asks each side that is switched on once and says how it went. */
export const checkUplytech = async ({ env = settingsEnv(), client = {} }: { env?: Env; client?: ClientDeps } = {}): Promise<Check[]> => {
  const config = uplytech(env)
  if (!config) return []
  const attempt = async (what: Check["what"], work: () => Promise<unknown>): Promise<Check> => {
    try {
      await work()
      return { what, result: "ok" }
    } catch (error) {
      return { what, result: error instanceof UplytechError ? error.code : "away" }
    }
  }
  const deps = { ...client, config }
  const checks = [await attempt("api", () => askUplytech({ name: "health", path: "/api/v1/health", open: true, reads: true }, deps))]
  if (config.plans) {
    checks.push(await attempt("plans", () => askUplytech({ name: "licenses", path: config.plans === "entitlements" ? `/api/v1/entitlements/${PRODUCT}/guilds/100000` : `/api/v1/licenses/verify?product_slug=${PRODUCT}&subject_type=discord_guild&subject_ref=100000`, reads: true }, deps)))
    await centralPlans.changed()
  }
  if (config.central) checks.push(await attempt("keys", () => readKeySet(config.central!.jwksUrl, client.fetcher)))
  if (config.companyData || config.sales) {
    const trouble = await refreshCompany({ config, client })
    checks.push({ what: "company", result: trouble ?? "ok" })
  }
  return checks
}

const readKeySet = async (url: string, fetcher: typeof fetch = fetch) => {
  const response = await fetcher(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(3000) })
  if (response.status === 404) throw new UplytechError("not_found")
  if (!response.ok) throw new UplytechError("away")
  const body = await response.json()
  if (!Array.isArray(body?.keys) || !body.keys.some((key: { kty?: unknown; crv?: unknown; kid?: unknown }) => key?.kty === "EC" && key.crv === "P-256" && key.kid)) throw new UplytechError("not_accepted")
}
