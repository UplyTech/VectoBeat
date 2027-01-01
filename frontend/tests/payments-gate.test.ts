/**
 * Issue #80 (owner decision 19.11.2026): paid plans are off on the server
 * until PAYMENTS_ENABLED=true. Checkout and portal answer 503
 * payments_disabled, the plan cards show "coming soon" instead of an order
 * button. Owners of an existing subscription keep the portal. No network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { sourceOf } from "./sources"
import {
  paymentsEnabled, createCheckoutHandlers, post, OWNER, stripeCalls, billingPortal, stripePortal,
  state, adminSubscriptions, Plans, PaymentsProvider, PlanView, configurations, portalParams,
} from "./support/payments-gate"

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
    state.subscriptions = []
    const closed = await route.POST(post(url, { discordId: OWNER }))
    assert.equal(closed.status, 503, url)
    assert.deepEqual(await closed.json(), { error: "payments_disabled" })
    // A running subscription stays manageable (payment method, cancellation).
    state.subscriptions = [{ id: "sub_1", status: "active" }]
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
  state.subscriptions = []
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
        { enabled } as React.ComponentProps<typeof PaymentsProvider>,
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
  assert.match(sourceOf("app/page.tsx"), /<Plans compact paymentsEnabled=\{paymentsEnabled\(\)\} \/>/)
  assert.match(sourceOf("app/pricing/page.tsx"), /<Plans paymentsEnabled=\{paymentsEnabled\(\)\} \/>/)
  assert.match(sourceOf("app/control-panel/layout.tsx"), /<PaymentsProvider enabled=\{paymentsEnabled\(\)\}>/)
})

test("security review F6: running or unpaid subscriptions keep the portal, without plan changes", async () => {
  const url = "https://vectobeat.example/api/billing/portal"
  for (const status of ["canceled", "incomplete_expired", "incomplete", "paused"]) {
    state.subscriptions = [{ id: "sub_1", status }]
    assert.equal((await billingPortal.POST(post(url, { discordId: OWNER }))).status, 503, status)
  }
  for (const status of ["active", "trialing", "past_due", "unpaid"]) {
    state.subscriptions = [{ id: "sub_0", status: "canceled" }, { id: "sub_1", status }]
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
