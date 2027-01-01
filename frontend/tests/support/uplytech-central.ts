/** What the tests "uplytech-central" share. */
import { generateKeyPairSync, sign } from "node:crypto"
import { uplytech } from "@/lib/uplytech/config"
import { createBreaker } from "@/lib/uplytech/client"
import { memoryStore } from "@/lib/uplytech/store"
import { createFakePrisma, type Row } from "../fake-prisma"

const prisma = require("@/lib/prisma") as Record<string, unknown>
export const { handleCentral, CENTRAL_ROUTES, BASE } = require("@/lib/uplytech/central") as typeof import("@/lib/uplytech/central")
export const GUILD = "123456789012345678"
export const PERSON = "111111111111111111"
export const ENV = { UPLYTECH_ENABLED: "true", UPLYTECH_API_URL: "https://api.test", UPLYTECH_API_KEY: "utk_very_secret", UPLYTECH_CENTRAL_ACCESS: "true", UPLYTECH_EVENTS_PATH: "/api/v1/services/events", UPLYTECH_ACCOUNT_LINK: "true", UPLYTECH_WEBHOOK_SECRET: "whsec_very_secret_too" }
export const config = uplytech(ENV)!
const pair = generateKeyPairSync("ec", { namedCurve: "P-256" })
export const keys = async (kid: string) => (kid === "k1" ? pair.publicKey : null)
const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
let counter = 0

export const pass = (method: string, address: string, scopes: string[], more: Record<string, unknown> = {}) => {
  const now = Math.floor(Date.now() / 1000)
  const text = `${encode({ alg: "ES256", kid: "k1" })}.${encode({ iss: "https://api.test", aud: "svc:vectobeat", sub: "usr_7", scopes, htm: method, htu: address, iat: now, exp: now + 60, jti: `central-${++counter}`, ...more })}`
  return `${text}.${sign("sha256", Buffer.from(text), { key: pair.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`
}

export const world = () => {
  const tables: Record<string, Row[]> = { teamAudit: [], subscription: [], proDay: [], userProfile: [{ discordId: PERSON, username: "kim" }], contactMessage: [], contactMessageThread: [], supportMail: [], serverSetting: [], uplytechAccount: [], uplytechEvent: [], automationAction: [] }
  const db = createFakePrisma(tables, { uplytechEvent: { tries: 0, nextAt: new Date(0), createdAt: new Date(0) }, uplytechAccount: { linkedAt: new Date() } }) as Record<string, any>
  const store = memoryStore()
  const ask = async (method: string, address: string, scopes: string[], { body, more, limit = async () => 0 }: { body?: unknown; more?: Record<string, unknown>; limit?: (_key: string) => Promise<number> } = {}) => {
    const url = new URL(`${BASE}${address}`, "https://vectobeat.test")
    const request = new Request(url, { method, headers: { authorization: `Bearer ${pass(method, url.pathname, scopes, more)}` }, ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }) })
    const response = await handleCentral(request, { config, keys, store, limit, db })
    return { status: response.status, body: await response.json(), headers: response.headers }
  }
  return { tables, db, store, ask }
}

export const withDatabase = async (db: unknown, work: () => Promise<void>) => {
  const before = prisma.getPrismaClient
  prisma.getPrismaClient = () => db
  try {
    await work()
  } finally {
    prisma.getPrismaClient = before
  }
}

export const actor = { discordId: "uplytech:usr_7", name: "UplyTech" }
export const until = () => new Date(Date.now() + 30 * 86_400_000).toISOString()
const DAY = 86_400_000

/** Stripe as far as it is needed here. Remembers what was asked. */
export const fakeStripe = (subscription: Record<string, unknown>, followUp: string | null = null) => {
  const calls: string[] = []
  return {
    calls,
    stripe: {
      subscriptions: { retrieve: async () => subscription as never, update: async () => void calls.push("at period end"), cancel: async () => void calls.push("cancel") },
      subscriptionSchedules: { retrieve: async () => ({ metadata: (followUp ? { followUp } : {}) as Record<string, string> }), release: async () => void calls.push("release") },
    },
  }
}

export const paidUntil = Math.floor((Date.now() + 20 * DAY) / 1000)
export const running = { id: "sub_1", status: "active", cancel_at_period_end: false, items: { data: [{ current_period_end: paidUntil }] } }
export const dates = { currentPeriodStart: new Date(), currentPeriodEnd: new Date(paidUntil * 1000), createdAt: new Date(), updatedAt: new Date() }
export const client = (fetcher: unknown) => ({ fetcher: fetcher as typeof fetch, store: memoryStore(), breaker: createBreaker(), wait: async () => undefined })
