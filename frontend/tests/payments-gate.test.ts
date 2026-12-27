/**
 * Issue #80 (owner decision 19.11.2026): paid plans are off on the server
 * until PAYMENTS_ENABLED=true. Checkout and portal answer 503
 * payments_disabled, the plan cards show "coming soon" instead of an order
 * button. Owners of an existing subscription keep the portal. No network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import https from "node:https"
import http from "node:http"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { NextRequest } from "next/server"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_for_tests"
delete process.env.PAYMENTS_ENABLED

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
const { paymentsEnabled, resetPortalConfigurationCache } = require("@/lib/payments") as typeof import("@/lib/payments")
const { createCheckoutHandlers } = require("@/app/api/checkout/route")
const billingPortal = require("@/app/api/billing/portal/route") as { POST: (req: NextRequest) => Promise<Response> }
const stripePortal = require("@/app/api/stripe/portal/route") as { POST: (req: NextRequest) => Promise<Response> }
const adminSubscriptions = require("@/app/api/admin/subscriptions/route") as { POST: (req: NextRequest) => Promise<Response> }
const { Plans } = require("@/components/plans") as typeof import("@/components/plans")
const { PlanView } = require("@/components/panel/plan-view") as typeof import("@/components/panel/plan-view")
const { PaymentsProvider } = require("@/components/panel/payments") as typeof import("@/components/panel/payments")
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "111111111111111111"
const KEY = `vbk_${OWNER}_signature`
const stripeCalls: string[] = []
let subscriptions: unknown[] = []
const portalParams: Array<Record<string, unknown>> = []
const configurations: Array<Record<string, any>> = []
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
  subscriptions = []
  delete process.env.PAYMENTS_ENABLED
  patch(db, "verifyUserApiKey", (key: string, id: string) => key === KEY && id === OWNER)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, email: null, guilds: [{ id: "g1", name: "G", isAdmin: true }] }))
  patch(db, "getUserRole", async () => "admin")
  patch(db, "getUserContact", async (id: string) => ({ email: null, phone: null, stripeCustomerId: `cus_${id}` }))
  patch(db, "getUserSubscriptions", async () => subscriptions)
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

const post = (url: string, body: Record<string, unknown>) =>
  new NextRequest(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${KEY}` },
      body: JSON.stringify(body),
    }),
  )

test("the switch is off unless PAYMENTS_ENABLED is true or 1", () => {
  assert.equal(paymentsEnabled({}), false)
  assert.equal(paymentsEnabled({ PAYMENTS_ENABLED: "false" }), false)
  assert.equal(paymentsEnabled({ PAYMENTS_ENABLED: "yes" }), false)
  assert.equal(paymentsEnabled({ PAYMENTS_ENABLED: "true" }), true)
  assert.equal(paymentsEnabled({ PAYMENTS_ENABLED: " 1 " }), true)
  const example = require("node:fs").readFileSync(require("node:path").join(process.cwd(), "..", ".env.example"), "utf8")
  assert.match(example, /^PAYMENTS_ENABLED=false$/m)
})

test("checkout answers 503 payments_disabled and creates no Stripe session", async () => {
  const res = await createCheckoutHandlers({ verifyUser: async () => ({ valid: true, user: { guilds: [{ id: "g1", isAdmin: true }] } }) }).POST(
    post("https://vectobeat.example/api/checkout", {
      tierId: "pro",
      billingCycle: "monthly",
      customerEmail: "fan@example.org",
      discordId: OWNER,
      guildId: "g1",
      ageConfirmed: true,
      earlyStartConfirmed: true,
    }),
  )
  assert.equal(res.status, 503)
  assert.deepEqual(await res.json(), { error: "payments_disabled" })
  assert.deepEqual(stripeCalls, [])
})

test("the portal is closed for accounts without a subscription and open for running ones", async () => {
  for (const [route, url] of [
    [billingPortal, "https://vectobeat.example/api/billing/portal"],
    [stripePortal, "https://vectobeat.example/api/stripe/portal"],
  ] as const) {
    subscriptions = []
    const closed = await route.POST(post(url, { discordId: OWNER }))
    assert.equal(closed.status, 503, url)
    assert.deepEqual(await closed.json(), { error: "payments_disabled" })
    // A running subscription stays manageable (payment method, cancellation).
    subscriptions = [{ id: "sub_1", status: "active" }]
    assert.equal((await route.POST(post(url, { discordId: OWNER }))).status, 200, url)
  }
  assert.deepEqual(stripeCalls, ["portal", "portal"])
})

test("staff cannot create a paid subscription while sales are off", async () => {
  const res = await adminSubscriptions.POST(
    post("https://vectobeat.example/api/admin/subscriptions", { discordId: OWNER, updates: { discordServerId: "g1", pricePerMonth: 5 } }),
  )
  assert.equal(res.status, 503)
  assert.deepEqual(stripeCalls, [])
})

test("with PAYMENTS_ENABLED=true the portal opens without a subscription again", async () => {
  process.env.PAYMENTS_ENABLED = "true"
  subscriptions = []
  assert.equal((await billingPortal.POST(post("https://vectobeat.example/api/billing/portal", { discordId: OWNER }))).status, 200)
  assert.deepEqual(stripeCalls, ["portal"])
})

test("the plan cards show the note instead of an order button while sales are off", () => {
  for (const compact of [false, true]) {
    const off = renderToStaticMarkup(createElement(Plans, { compact, paymentsEnabled: false }))
    // Starter and Pro; Free stays available and Enterprise is only a request.
    assert.equal((off.match(/data-payments-soon/g) ?? []).length, 2)
    assert.match(off, /Bezahlpläne folgen in Kürze/)
    assert.doesNotMatch(off, /Starter wählen|Pro wählen|href="\/pricing#/)
    assert.match(off, /href="\/enterprise"/)
    const on = renderToStaticMarkup(createElement(Plans, { compact, paymentsEnabled: true }))
    assert.doesNotMatch(on, /data-payments-soon/)
  }
  // Without the prop nothing is sold.
  assert.match(renderToStaticMarkup(createElement(Plans)), /data-payments-soon/)
})

test("the plan view of the panel offers no plan change while sales are off", () => {
  const view = (enabled: boolean) =>
    renderToStaticMarkup(
      createElement(
        PaymentsProvider,
        { enabled, children: null },
        createElement(PlanView, { guildId: "1", tier: "pro", subscription: null, total: { plans: 1, monthly: 14.99 }, dueSoon: true, onPay: () => undefined }),
      ),
    )
  assert.match(view(false), /data-payments-soon/)
  assert.doesNotMatch(view(false), /href="\/pricing"|Jetzt zahlen/)
  assert.match(view(true), /href="\/pricing"/)
  // Cancelling is possible in both cases.
  for (const enabled of [true, false]) assert.match(view(enabled), /href="\/vertraege-kuendigen"[^>]*>Verträge hier kündigen/)
})

test("both plan pages and the panel pass on the server switch", () => {
  const fs = require("node:fs") as typeof import("node:fs")
  assert.match(fs.readFileSync("app/page.tsx", "utf8"), /<Plans compact paymentsEnabled=\{paymentsEnabled\(\)\} \/>/)
  assert.match(fs.readFileSync("app/pricing/page.tsx", "utf8"), /<Plans paymentsEnabled=\{paymentsEnabled\(\)\} \/>/)
  assert.match(fs.readFileSync("app/control-panel/layout.tsx", "utf8"), /<PaymentsProvider enabled=\{paymentsEnabled\(\)\}>/)
})

test("security review F6: running or unpaid subscriptions keep the portal, without plan changes", async () => {
  const url = "https://vectobeat.example/api/billing/portal"
  for (const status of ["canceled", "incomplete_expired", "incomplete", "paused"]) {
    subscriptions = [{ id: "sub_1", status }]
    assert.equal((await billingPortal.POST(post(url, { discordId: OWNER }))).status, 503, status)
  }
  for (const status of ["active", "trialing", "past_due", "unpaid"]) {
    subscriptions = [{ id: "sub_0", status: "canceled" }, { id: "sub_1", status }]
    assert.equal((await billingPortal.POST(post(url, { discordId: OWNER }))).status, 200, status)
  }
  assert.equal((await stripePortal.POST(post("https://vectobeat.example/api/stripe/portal", { discordId: OWNER }))).status, 200)
  // One configuration per process, plan changes off, cancellation and payment method on.
  assert.equal(configurations.length, 1)
  assert.equal(configurations[0].features.subscription_update.enabled, false)
  assert.equal(configurations[0].features.subscription_cancel.enabled, true)
  assert.equal(configurations[0].features.payment_method_update.enabled, true)
  assert.equal(portalParams.length, 5)
  for (const params of portalParams) assert.equal(params.configuration, "bpc_restricted")

  // With sales on, the account's default configuration applies.
  process.env.PAYMENTS_ENABLED = "true"
  portalParams.length = 0
  assert.equal((await billingPortal.POST(post(url, { discordId: OWNER }))).status, 200)
  assert.equal(portalParams[0].configuration, undefined)
})

test("review N7a: an existing restricted portal configuration is reused, not created again", async () => {
  const { portalConfigurationFor, RESTRICTED_PORTAL_VERSION } = await import("@/lib/payments")
  const created: unknown[] = []
  const client = {
    billingPortal: {
      configurations: {
        list: async () => ({
          data: [
            { id: "bpc_old", metadata: { vectobeat: "payments_disabled" } as Record<string, string> },
            { id: "bpc_current", metadata: { vectobeat: "payments_disabled", version: RESTRICTED_PORTAL_VERSION } },
          ],
        }),
        create: async (params: unknown) => {
          created.push(params)
          return { id: "bpc_new" }
        },
      },
    },
  }
  resetPortalConfigurationCache()
  assert.deepEqual(await portalConfigurationFor(client, {}), { configuration: "bpc_current" })
  resetPortalConfigurationCache()
  assert.deepEqual(await portalConfigurationFor(client, {}), { configuration: "bpc_current" }, "after a restart as well")
  assert.equal(created.length, 0)
  resetPortalConfigurationCache()
  const empty = { billingPortal: { configurations: { ...client.billingPortal.configurations, list: async () => ({ data: [] }) } } }
  assert.deepEqual(await portalConfigurationFor(empty, {}), { configuration: "bpc_new" })
  assert.equal(created.length, 1)
})
