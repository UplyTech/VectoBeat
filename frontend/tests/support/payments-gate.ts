/** What the tests "payments-gate" share. */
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
delete process.env.PAYMENTS_ENABLED
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
export const { paymentsEnabled, resetPortalConfigurationCache } = require("@/lib/payments") as typeof import("@/lib/payments")
export const { createCheckoutHandlers } = require("@/app/api/checkout/route")
export const billingPortal = require("@/app/api/billing/portal/route") as { POST: (req: NextRequest) => Promise<Response> }
export const stripePortal = require("@/app/api/stripe/portal/route") as { POST: (req: NextRequest) => Promise<Response> }
export const adminSubscriptions = require("@/app/api/admin/subscriptions/route") as { POST: (req: NextRequest) => Promise<Response> }
export const { Plans } = require("@/components/plans") as typeof import("@/components/plans")
export const { PlanView } = require("@/components/panel/plan-view") as typeof import("@/components/panel/plan-view")
export const { PaymentsProvider } = require("@/components/panel/payments") as typeof import("@/components/panel/payments")
export const OWNER = "111111111111111111"
const KEY = `vbk_${OWNER}_signature`
export const stripeCalls: string[] = []

/** What a test may change. */
export const state: { subscriptions: unknown[] } = { subscriptions: [] }

export const portalParams: Array<Record<string, unknown>> = []
export const configurations: Array<Record<string, any>> = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []

const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  stripeCalls.length = 0
  portalParams.length = 0
  configurations.length = 0
  resetPortalConfigurationCache()
  state.subscriptions = []
  delete process.env.PAYMENTS_ENABLED
  patch(db, "verifyUserApiKey", (key: string, id: string) => key === KEY && id === OWNER)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, email: null, guilds: [{ id: "g1", name: "G", isAdmin: true }] }))
  patch(db, "getUserRole", async () => "admin")
  patch(db, "getUserContact", async (id: string) => ({ email: null, phone: null, stripeCustomerId: `cus_${id}` }))
  patch(db, "getUserSubscriptions", async () => state.subscriptions)
  patch(stripe.billingPortal.configurations, "list", async () => ({
    data: configurations.map((params, index) => ({ id: index === 0 ? "bpc_restricted" : `bpc_${index}`, metadata: params.metadata })),
  }))
  patch(stripe.billingPortal.configurations, "create", async (params: Record<string, any>) => {
    configurations.push(params)
    return { id: "bpc_restricted" }
  })
  patch(stripe.billingPortal.sessions, "create", async (params: Record<string, unknown>) => {
    portalParams.push(params)
    stripeCalls.push("portal")
    return { url: "https://billing.example.test/portal" }
  })
  patch(stripe.checkout.sessions, "create", async () => {
    stripeCalls.push("checkout")
    return { url: "https://checkout.example.test" }
  })
  patch(stripe.subscriptions, "create", async () => {
    stripeCalls.push("subscription")
    return { id: "sub_x" }
  })
})

test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

export const post = (url: string, body: Record<string, unknown>) =>
  new NextRequest(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
    }),
  )
