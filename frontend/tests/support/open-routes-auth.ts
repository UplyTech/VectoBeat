/** What the tests "open-routes-auth" share. */
import test from "node:test"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;

(https as unknown as Record<string, unknown>).request = blocked
;

(http as unknown as Record<string, unknown>).request = blocked
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_for_tests"
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
export const OWNER = "111111111111111111"
export const VICTIM = "999999999999999999"
export const ADMIN = "333333333333333333"
export const keyFor = (id: string) => `vbk_${id}_signature`
export const writes: string[] = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []

const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  writes.length = 0
  patch(db, "verifyUserApiKey", (key: string, id: string) => key === keyFor(id))
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, email: null, guilds: [] }))
  patch(db, "getUserRole", async (id: string) => (id === ADMIN ? "admin" : "member"))
  patch(db, "getUserSecurity", async (id: string) => ({ discordId: id, twoFactorSecret: `SECRET-${id}`, twoFactorEnabled: true }))
  patch(db, "updateUserSecurity", async (id: string) => {
    writes.push(`security ${id}`)
    return {}
  })
  patch(db, "getUserPreferences", async (id: string) => ({ discordId: id, fullName: `name-${id}` }))
  patch(db, "updateUserPreferences", async (id: string) => {
    writes.push(`prefs ${id}`)
    return {}
  })
  patch(db, "getSubscriptionById", async (id: string) => ({ id, tier: "pro" }))
  patch(db, "updateSubscriptionById", async (id: string) => {
    writes.push(`sub ${id}`)
    return { id }
  })
  patch(db, "deleteSubscriptionById", async (id: string) => {
    writes.push(`delete ${id}`)
    return true
  })
  patch(db, "getUserSubscriptions", async () => [])
  patch(db, "getUserContact", async (id: string) => ({ email: null, phone: null, stripeCustomerId: `cus_${id}` }))
  patch(stripe.subscriptions, "retrieve", async () => ({
    id: "sub_victim",
    customer: { id: `cus_${VICTIM}`, name: "Victim", email: "victim@example.test", address: null },
    latest_invoice: null,
    items: { data: [] },
  }))
})

test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

export const req = (method: string, url: string, opts: { key?: string; body?: unknown; form?: FormData; cookieId?: string } = {}) => {
  const headers: Record<string, string> = {}
  if (opts.key) headers.authorization = `Bearer ${opts.key}`
  if (opts.cookieId) headers.cookie = `discord_user_id=${opts.cookieId}`
  let body: BodyInit | undefined
  if (opts.form) body = opts.form
  else if (opts.body !== undefined) {
    headers["content-type"] = "application/json"
    body = JSON.stringify(opts.body)
  }
  return new NextRequest(new Request(`https://vectobeat.example${url}`, { method, headers, body }))
}

export const route = (path: string) => require(`@/app/api/${path}/route`)
export const ctx = { params: Promise.resolve({ id: "sub_1" }) }
