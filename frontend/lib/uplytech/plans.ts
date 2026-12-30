import { LEGACY_TIER_MAP, isMembershipTier, type MembershipTier } from "../memberships"
import { askUplytech, UplytechError, type ClientDeps } from "./client"
import { PRODUCT, uplytech, type UplytechConfig } from "./config"
import { note, sharedStore, type Store } from "./store"

/**
 * Plans that UplyTech has given to a server. They only count where VectoBeat has
 * nothing of its own (getGuildSubscriptionTier in lib/db.ts asks in that order).
 * An answer is good for five minutes. While the API is away the last one counts, for a day at most.
 */
export const FRESH_MS = 5 * 60_000
export const KEPT_MS = 24 * 3_600_000
const AT_ONCE = 100
const COLLECT_MS = 10
/** After a failure nobody asks again for this long, and nobody waits longer than MOST_MS for an answer. */
const REST_MS = 30_000
const MOST_MS = 2000
const CHANGED = "plans:changed"
export const HELD = "plans:held"

export type CentralPlan = { tier: MembershipTier; until: string | null; license: string | null; at: number }
type Raw = any
type Deps = Omit<ClientDeps, "config"> & { config?: () => UplytechConfig | null; store?: Store; now?: () => number; collectMs?: number; mostMs?: number }

export const isGuildId = (value: unknown): value is string => typeof value === "string" && /^\d{5,20}$/.test(value)
const past = (until: unknown, now: number) => typeof until === "string" && !(Date.parse(until) > now)

export const createPlanReader = (deps: Deps = {}) => {
  const { config: readConfig = () => uplytech(), store = sharedStore, now = Date.now, collectMs = COLLECT_MS, mostMs = MOST_MS, ...net } = deps

  const tierOf = (name: unknown, config: UplytechConfig): MembershipTier => {
    const theirs = String(name ?? "").trim().toLowerCase()
    const ours = config.tierMap[theirs] ?? (isMembershipTier(theirs) ? theirs : Object.hasOwn(LEGACY_TIER_MAP, theirs) ? LEGACY_TIER_MAP[theirs] : null)
    if (ours) return ours
    void note("plan-name", theirs, store, now())
    return "free"
  }

  const ask = async (ids: string[], config: UplytechConfig): Promise<Map<string, CentralPlan>> => {
    const at = now()
    const result = new Map<string, CentralPlan>()
    if (config.plans === "entitlements") {
      const answers: Raw[] = []
      for (let start = 0; start < ids.length; start += 10) {
        answers.push(...(await Promise.all(ids.slice(start, start + 10).map((id) => askUplytech({ name: "entitlements", path: `/api/v1/entitlements/${PRODUCT}/guilds/${id}`, reads: true }, { ...net, store, config })))))
      }
      ids.forEach((id, index) => {
        const row = answers[index]
        if (typeof row?.licensed !== "boolean" || String(row.guild_id) !== id) throw new UplytechError("not_accepted")
        // The other side decides whether a period that is over still counts.
        const until = typeof row.current_period_end === "string" && !past(row.current_period_end, at) ? row.current_period_end : null
        result.set(id, { tier: row.licensed ? tierOf(row.tier, config) : "free", until: row.licensed ? until : null, license: null, at })
      })
      return result
    }
    const rows: Raw = await askUplytech({ name: "licenses", path: "/api/v1/licenses/verify/bulk", body: { product_slug: PRODUCT, subject_type: "discord_guild", subject_refs: ids }, reads: true }, { ...net, store, config })
    if (!Array.isArray(rows)) throw new UplytechError("not_accepted")
    for (const id of ids) {
      const row = rows.find((entry: Raw) => entry?.subject?.ref === id)
      if (typeof row?.licensed !== "boolean") throw new UplytechError("not_accepted")
      const counts = row.licensed && !past(row.expires_at ?? undefined, at)
      result.set(id, { tier: counts ? tierOf(row.tier, config) : "free", until: counts ? (row.expires_at ?? null) : null, license: counts ? (row.license_id ?? null) : null, at })
    }
    return result
  }

  // Questions that come at the same time share one request.
  let waiting = new Map<string, Array<{ done: (_plan: CentralPlan) => void; failed: (_error: unknown) => void }>>()
  const running = new Map<string, Promise<CentralPlan>>()
  const send = async () => {
    const batch = waiting
    waiting = new Map()
    const config = readConfig()
    const ids = [...batch.keys()]
    for (let start = 0; start < ids.length; start += AT_ONCE) {
      const part = ids.slice(start, start + AT_ONCE)
      try {
        if (!config?.plans) throw new UplytechError("off")
        const plans = await ask(part, config)
        for (const id of part) batch.get(id)!.forEach(({ done }) => done(plans.get(id)!))
      } catch (error) {
        for (const id of part) batch.get(id)!.forEach(({ failed }) => failed(error))
      }
    }
  }
  const load = (id: string) => {
    const known = running.get(id)
    if (known) return known
    const work = new Promise<CentralPlan>((done, failed) => {
      if (!waiting.size) setTimeout(() => void send(), collectMs)
      waiting.set(id, [...(waiting.get(id) ?? []), { done, failed }])
    }).finally(() => running.delete(id))
    running.set(id, work)
    return work
  }

  const known = async (id: string): Promise<CentralPlan | null> => {
    try {
      return JSON.parse((await store.get(`plan:${id}`)) ?? "null")
    } catch {
      return null
    }
  }

  let restUntil = 0
  /** Asks and remembers the answer, also when whoever asked has stopped waiting. */
  const refresh = async (guildId: string): Promise<CentralPlan | null> => {
    if (now() < restUntil) return null
    try {
      const fresh = await load(guildId)
      await store.set(`plan:${guildId}`, JSON.stringify(fresh), KEPT_MS / 1000)
      await store.put(HELD, guildId, fresh.tier === "free" ? null : JSON.stringify(fresh))
      return fresh
    } catch {
      restUntil = now() + REST_MS
      return null
    }
  }
  const patience = (work: Promise<CentralPlan | null>) => {
    let timer: ReturnType<typeof setTimeout>
    const enough = new Promise<null>((done) => {
      timer = setTimeout(() => done(null), mostMs)
    })
    return Promise.race([work, enough]).finally(() => clearTimeout(timer))
  }

  /** What UplyTech says about a server, or null when nobody knows. */
  const plan = async (guildId: string): Promise<CentralPlan | null> => {
    if (!readConfig()?.plans || !isGuildId(guildId)) return null
    const [last, all, own] = await Promise.all([known(guildId), store.get(CHANGED), store.get(`${CHANGED}:${guildId}`)])
    if (last && now() - last.at < FRESH_MS && last.at > Number(all ?? 0) && last.at > Number(own ?? 0)) return last
    return (await patience(refresh(guildId))) ?? (last && now() - last.at < KEPT_MS ? last : null)
  }

  return {
    plan,
    /** Never throws and never waits when the connection is off. */
    tier: async (guildId: string): Promise<MembershipTier> => {
      const found = await plan(guildId).catch(() => null)
      return found && !past(found.until ?? undefined, now()) ? found.tier : "free"
    },
    /** Something has changed over there: ask again next time, but keep the last answer in case nobody replies. */
    changed: (guildId?: string) => {
      restUntil = 0
      return store.set(guildId ? `${CHANGED}:${guildId}` : CHANGED, String(now()), KEPT_MS / 1000)
    },
    /** Servers for which UplyTech named a plan within the last day. */
    held: async () =>
      Object.entries(await store.all(HELD)).flatMap(([guildId, value]) => {
        const entry = JSON.parse(value) as CentralPlan
        return now() - entry.at < KEPT_MS && !past(entry.until ?? undefined, now()) ? [{ guildId, tier: entry.tier, until: entry.until, at: new Date(entry.at).toISOString() }] : []
      }),
  }
}

export const centralPlans = createPlanReader()
