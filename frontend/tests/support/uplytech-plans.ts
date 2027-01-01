/** What the tests "uplytech-plans" share. */
import { createHmac } from "node:crypto"
import { createBreaker } from "@/lib/uplytech/client"
import { uplytech } from "@/lib/uplytech/config"
import { createPlanReader } from "@/lib/uplytech/plans"
import { memoryStore } from "@/lib/uplytech/store"

export const GUILD = "123456789012345678"
export const OTHER = "223456789012345678"
export const ENV = { NODE_ENV: "production", UPLYTECH_ENABLED: "true", UPLYTECH_API_URL: "https://api.test/", UPLYTECH_API_KEY: "utk_secret", UPLYTECH_WEBHOOK_SECRET: "a".repeat(32) }
export const MINUTE = 60_000

export const world = (env: Record<string, string> = ENV) => {
  const state = { now: 1_800_000_000_000, away: false, asked: [] as Array<{ url: string; body: any; headers: Record<string, string> }>, plans: { [GUILD]: "pro" } as Record<string, string>, until: null as string | null }
  const fetcher = (async (url: string, init: RequestInit) => {
    const body = init.body ? JSON.parse(String(init.body)) : null
    state.asked.push({ url, body, headers: init.headers as Record<string, string> })
    if (state.away) throw new Error("away")
    return Response.json(body.subject_refs.map((ref: string) => ({ licensed: ref in state.plans, tier: state.plans[ref] ?? "free", features: [], license_id: null, expires_at: state.until, subject: { type: "discord_guild", ref } })))
  }) as unknown as typeof fetch
  const store = memoryStore(() => state.now)
  const reader = createPlanReader({ config: () => uplytech(env), store, now: () => state.now, fetcher, breaker: createBreaker(() => state.now), wait: async () => undefined, collectMs: 0 })
  return { state, store, reader }
}

export const SECRET = "s".repeat(32)
export const signed = (body: string, seconds: number, secret = SECRET) => `t=${seconds},v1=${createHmac("sha256", secret).update(`${seconds}.${body}`).digest("hex")}`
export const NOW = 1_800_000_000_000
export const config = uplytech({ ...ENV, UPLYTECH_WEBHOOK_SECRET: `${"o".repeat(32)},${SECRET}` })
export const hook = (body: string, signature: string | null) => new Request("https://vectobeat.test/api/webhooks/uplytech", { method: "POST", body, headers: signature ? { "x-uplytech-signature": signature } : {} })
export const prisma = require("@/lib/prisma") as Record<string, unknown>
export const db = require("@/lib/db") as typeof import("@/lib/db")
