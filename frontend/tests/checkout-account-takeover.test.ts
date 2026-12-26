/**
 * Attack path from the round 4 review (A3): an attacker who knows a victim's
 * email used /api/checkout to (1) link the victim's Stripe customer and email
 * to their own account, (2) pull the victim's subscriptions into their account
 * through GET /api/subscriptions and (3) gain the victim's tickets and guilds.
 * Every step must now be refused. Stripe and the database are stubbed; the
 * network is blocked so nothing leaves the machine.
 */
import test from "node:test"
import assert from "node:assert/strict"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked
process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_for_tests"
process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_placeholder"
process.env.STRIPE_PRICE_PRO_MONTHLY = "4.99"
process.env.STRIPE_PRICE_PRO_YEARLY = "49.99"
// The checkout flow with sales on; the switch itself: payments-gate.test.ts.
process.env.PAYMENTS_ENABLED = "true"

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
const { createCheckoutHandlers } = require("@/app/api/checkout/route")
const { mayAdoptStripeCustomer } = require("@/lib/stripe-customers")
const { syncSubscriptionsFromStripe, subscriptionBelongsTo } = require("@/app/api/subscriptions/route")
const nextHeaders = require("next/headers") as Record<string, unknown>
/* eslint-enable @typescript-eslint/no-require-imports */

const ATTACKER = "111111111111111111"
const VICTIM = "999999999999999999"
const ATTACKER_GUILD = "222222222222222222"
const VICTIM_GUILD = "888888888888888888"
const VICTIM_EMAIL = "victim@example.test"
const ATTACKER_EMAIL = "attacker@example.test"

const victimCustomer = { id: "cus_victim", email: VICTIM_EMAIL, metadata: { discordId: VICTIM }, phone: null, name: "Victim" }

type Calls = {
  contacts: Array<Record<string, unknown>>
  created: Array<Record<string, unknown>>
  listedEmails: string[]
  upserts: Array<Record<string, unknown>>
}
const calls: Calls = { contacts: [], created: [], listedEmails: [], upserts: [] }

const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  calls.contacts = []
  calls.created = []
  calls.listedEmails = []
  calls.upserts = []
  patch(db, "getUserContact", async () => ({ email: null, phone: null, stripeCustomerId: null }))
  patch(db, "upsertUserContact", async (payload: Record<string, unknown>) => {
    calls.contacts.push(payload)
  })
  patch(db, "getUserPreferences", async () => null)
  patch(db, "getStoredUserProfile", async () => null)
  patch(db, "upsertSubscription", async (payload: Record<string, unknown>) => {
    calls.upserts.push(payload)
    return null
  })
  patch(stripe.customers, "list", async ({ email }: { email: string }) => {
    calls.listedEmails.push(email)
    return { data: email === VICTIM_EMAIL ? [victimCustomer] : [] }
  })
  patch(stripe.customers, "create", async (params: Record<string, unknown>) => {
    calls.created.push(params)
    return { id: "cus_new", email: params.email, metadata: params.metadata, phone: null, name: null }
  })
  patch(stripe.customers, "update", async (id: string, params: Record<string, unknown>) => ({ id, ...params, metadata: params.metadata ?? {} }))
  patch(stripe.checkout.sessions, "create", async () => ({ url: "https://checkout.example.test/session" }))
  patch(stripe.subscriptions, "list", async () => ({
    data: [
      {
        id: "sub_victim",
        status: "active",
        metadata: { discordId: VICTIM, guildId: VICTIM_GUILD, tierId: "pro" },
        items: { data: [{ price: { unit_amount: 1000, recurring: { interval: "month" } } }] },
      },
    ],
  }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

// The attacker has a valid session for their own account only.
const verifyUser = async (request: NextRequest, discordId: string) => {
  const valid = request.headers.get("authorization") === "Bearer attacker-session" && discordId === ATTACKER
  return {
    valid,
    token: valid ? "attacker-session" : null,
    sessionHash: null,
    user: valid
      ? { id: ATTACKER, email: ATTACKER_EMAIL, guilds: [{ id: ATTACKER_GUILD, name: "Mine", isAdmin: true }] }
      : null,
  } as never
}

const checkout = (body: Record<string, unknown>, session = true) =>
  createCheckoutHandlers({ verifyUser }).POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json", ...(session ? { authorization: "Bearer attacker-session" } : {}) },
        body: JSON.stringify({ tierId: "pro", billingCycle: "monthly", ageConfirmed: true, earlyStartConfirmed: true, ...body }),
      }),
    ),
  )

test("step 1a: checkout without a session is refused", async () => {
  const res = await checkout({ discordId: ATTACKER, customerEmail: VICTIM_EMAIL, guildId: ATTACKER_GUILD }, false)
  assert.equal(res.status, 401)
  assert.equal(calls.contacts.length + calls.created.length + calls.listedEmails.length, 0)
})

test("step 1b: checkout for the victim's discordId with the attacker's session is refused", async () => {
  const res = await checkout({ discordId: VICTIM, customerEmail: VICTIM_EMAIL, guildId: VICTIM_GUILD })
  assert.equal(res.status, 401)
  assert.equal(calls.contacts.length, 0)
})

test("step 1c: checkout for a guild the attacker does not administer is refused", async () => {
  const res = await checkout({ discordId: ATTACKER, customerEmail: VICTIM_EMAIL, guildId: VICTIM_GUILD })
  assert.equal(res.status, 403)
  assert.equal(calls.contacts.length, 0)
})

test("step 1d: the victim's email does not link the victim's Stripe customer or email", async () => {
  const res = await checkout({ discordId: ATTACKER, customerEmail: VICTIM_EMAIL, guildId: ATTACKER_GUILD })
  assert.equal(res.status, 200)
  // The victim's address is never used to look up a customer.
  assert.ok(!calls.listedEmails.includes(VICTIM_EMAIL))
  assert.equal(calls.created.length, 1)
  assert.deepEqual(calls.created[0].metadata, { discordId: ATTACKER })
  for (const contact of calls.contacts) {
    assert.equal(contact.discordId, ATTACKER)
    assert.notEqual(contact.email, VICTIM_EMAIL)
    assert.notEqual(contact.stripeCustomerId, "cus_victim")
  }
})

test("issue #55: checkout without the 18+ confirmation creates no Stripe session", async () => {
  let created = 0
  patch(stripe.checkout.sessions, "create", async () => {
    created += 1
    return { url: "https://checkout.example.test/session" }
  })
  for (const ageConfirmed of [undefined, false, "true", 1]) {
    const res = await checkout({ discordId: ATTACKER, customerEmail: ATTACKER_EMAIL, guildId: ATTACKER_GUILD, ageConfirmed })
    assert.equal(res.status, 400)
    assert.equal((await res.json()).error, "age_confirmation_required")
  }
  assert.equal(created, 0)
  assert.equal(calls.created.length, 0, "no Stripe customer either")
})

test("issue #55: the Stripe order page states the age limit and the session records the confirmation", async () => {
  let params: Record<string, any> | null = null
  patch(stripe.checkout.sessions, "create", async (value: Record<string, any>) => {
    params = value
    return { url: "https://checkout.example.test/session" }
  })
  const res = await checkout({ discordId: ATTACKER, customerEmail: ATTACKER_EMAIL, guildId: ATTACKER_GUILD, locale: "de" })
  assert.equal(res.status, 200)
  assert.ok(params)
  const sent = params as Record<string, any>
  assert.match(sent.custom_text.submit.message, /ab 18 Jahren/)
  assert.match(sent.metadata.ageConfirmedAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(sent.subscription_data.metadata.ageConfirmedAt, sent.metadata.ageConfirmedAt)
})

test("review H2: checkout without the early-start request creates no Stripe session", async () => {
  let created = 0
  patch(stripe.checkout.sessions, "create", async () => {
    created += 1
    return { url: "https://checkout.example.test/session" }
  })
  for (const earlyStartConfirmed of [undefined, false, "true", 1]) {
    const res = await checkout({
      discordId: ATTACKER,
      customerEmail: ATTACKER_EMAIL,
      guildId: ATTACKER_GUILD,
      earlyStartConfirmed,
    })
    assert.equal(res.status, 400)
    assert.equal((await res.json()).error, "early_start_confirmation_required")
  }
  assert.equal(created, 0)
  assert.equal(calls.created.length, 0, "no Stripe customer either")
})

test("review H2: the session records when the early start was requested", async () => {
  let params: Record<string, any> | null = null
  patch(stripe.checkout.sessions, "create", async (value: Record<string, any>) => {
    params = value
    return { url: "https://checkout.example.test/session" }
  })
  const res = await checkout({ discordId: ATTACKER, customerEmail: ATTACKER_EMAIL, guildId: ATTACKER_GUILD })
  assert.equal(res.status, 200)
  const sent = params as unknown as Record<string, any>
  assert.match(sent.metadata.earlyStartConfirmedAt, /^\d{4}-\d{2}-\d{2}T/)
  assert.equal(sent.subscription_data.metadata.earlyStartConfirmedAt, sent.metadata.earlyStartConfirmedAt)
})

test("review H2: the plan page asks for the early start with the compensation notice (DE/EN)", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { EARLY_START_COPY } = require("@/lib/legal/checkout")
  const fs = require("node:fs") as typeof import("node:fs")
  const path = require("node:path") as typeof import("node:path")
  /* eslint-enable @typescript-eslint/no-require-imports */
  assert.match(EARLY_START_COPY.de.label, /vor Ablauf der Widerrufsfrist mit der Leistung beginnt/)
  assert.match(EARLY_START_COPY.de.label, /Wertersatz/)
  assert.match(EARLY_START_COPY.de.required, /\bdu\b/)
  assert.match(EARLY_START_COPY.en.label, /before the withdrawal period ends/)
  assert.match(EARLY_START_COPY.en.label, /compensation/)
  const plans = fs.readFileSync(path.join(__dirname, "..", "components", "plans.tsx"), "utf8")
  assert.match(plans, /earlyStartConfirmed: true/)
  assert.match(plans, /if \(!earlyStart\) return setError\(early\.required\)/)
})

test("review H3: term, renewal and cancellation stand right above the Stripe order button", async () => {
  const sentFor = async (billingCycle: string, locale: string) => {
    let params: Record<string, any> | null = null
    patch(stripe.checkout.sessions, "create", async (value: Record<string, any>) => {
      params = value
      return { url: "https://checkout.example.test/session" }
    })
    const res = await checkout({ discordId: ATTACKER, customerEmail: ATTACKER_EMAIL, guildId: ATTACKER_GUILD, billingCycle, locale })
    assert.equal(res.status, 200)
    return params as unknown as Record<string, any>
  }
  const monthly = await sentFor("monthly", "de")
  const monthlyText = monthly.custom_text.submit.message as string
  assert.equal(monthly.line_items[0].price_data.recurring.interval, "month")
  assert.match(monthlyText, /^Mit Klick auf „Abonnieren“ bestellst du zahlungspflichtig\. Laufzeit 1 Monat\./)
  assert.match(monthlyText, /verlängert sich automatisch um jeweils 1 Monat/)
  assert.match(monthlyText, /Kündigen kannst du/)
  assert.match(monthlyText, /ab 18 Jahren/)
  assert.ok(monthlyText.length <= 1200, "Stripe allows 1200 characters")

  const yearly = await sentFor("yearly", "en")
  const yearlyText = yearly.custom_text.submit.message as string
  assert.equal(yearly.line_items[0].price_data.recurring.interval, "year")
  assert.match(yearlyText, /^Clicking “Subscribe” places an order with obligation to pay\. Term 12 months/)
  assert.match(yearlyText, /continues indefinitely/)
  assert.match(yearlyText, /1 month's notice/)
  assert.ok(yearlyText.length <= 1200)
})

test("§ 312j Abs. 3 BGB: own order button and Stripe's subscribe button with the binding notice", async () => {
  let params: Record<string, any> | null = null
  patch(stripe.checkout.sessions, "create", async (value: Record<string, any>) => {
    params = value
    return { url: "https://checkout.example.test/session" }
  })
  const res = await checkout({ discordId: ATTACKER, customerEmail: ATTACKER_EMAIL, guildId: ATTACKER_GUILD, locale: "de" })
  assert.equal(res.status, 200)
  const sent = params as unknown as Record<string, any>
  assert.equal(sent.submit_type, "subscribe")
  assert.match(sent.custom_text.submit.message, /^Mit Klick auf „Abonnieren“ bestellst du zahlungspflichtig\./)
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { OrderForm } = require("@/components/plans")
  const { createElement } = require("react") as typeof import("react")
  const { renderToStaticMarkup } = require("react-dom/server") as typeof import("react-dom/server")
  const { terms } = require("@/lib/legal/terms")
  const { documentText, listOpenPlaceholders } = require("@/lib/legal/types")
  /* eslint-enable @typescript-eslint/no-require-imports */
  const html = renderToStaticMarkup(createElement(OrderForm, orderFormProps(false)))
  // Plan, price, term and cancellation stand right above the only button (§ 312j Abs. 2 and 3 BGB).
  assert.match(html, /VectoBeat Pro, 14,99 a month|VectoBeat Pro, 14,99 im Monat/)
  assert.match(html, /plan-age-confirmation[\s\S]*plan-early-start-confirmation[\s\S]*Laufzeit 1 Monat[\s\S]*Zahlungspflichtig abonnieren<\/button>/)
  assert.equal((html.match(/<button/g) ?? []).length, 1)
  assert.match(documentText(terms.de), /auf „Zahlungspflichtig abonnieren“ klicken/)
  assert.match(documentText(terms.en), /click "Subscribe with obligation to pay"/)
  assert.doesNotMatch(listOpenPlaceholders(terms.de).join(" "), /312j/)
  assert.doesNotMatch(listOpenPlaceholders(terms.en).join(" "), /312j/)
})

test("review H3: the plan page shows the same term notice for the chosen cycle", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { OrderForm } = require("@/components/plans")
  const { createElement } = require("react") as typeof import("react")
  const { renderToStaticMarkup } = require("react-dom/server") as typeof import("react-dom/server")
  const { checkoutTermsNotice } = require("@/lib/legal/checkout")
  /* eslint-enable @typescript-eslint/no-require-imports */
  const show = (yearly: boolean) => renderToStaticMarkup(createElement(OrderForm, orderFormProps(yearly)))
  assert.ok(show(false).includes(checkoutTermsNotice("de", "monthly")))
  assert.ok(show(true).includes(checkoutTermsNotice("de", "yearly")))
})

function orderFormProps(yearly: boolean) {
  const guilds = [{ id: ATTACKER_GUILD, name: "Guild", isAdmin: true }]
  return { tier: "pro", yearly, price: (amount: number) => String(amount).replace(".", ","), session: { id: ATTACKER, email: ATTACKER_EMAIL, guilds }, guilds }
}

test("issue #55: checkout neither asks for nor passes on a phone number", async () => {
  let params: Record<string, any> | null = null
  patch(stripe.checkout.sessions, "create", async (value: Record<string, any>) => {
    params = value
    return { url: "https://checkout.example.test/session" }
  })
  const res = await checkout({
    discordId: ATTACKER,
    customerEmail: ATTACKER_EMAIL,
    guildId: ATTACKER_GUILD,
    customerPhone: "+49 170 0000000",
  })
  assert.equal(res.status, 200)
  const sent = params as unknown as Record<string, any>
  assert.equal(sent.phone_number_collection, undefined)
  assert.equal(JSON.stringify(sent).includes("170 0000000"), false)
  for (const created of calls.created) assert.equal(created.phone, undefined)
  for (const contact of calls.contacts) assert.equal(contact.phone, undefined)
})

test("an existing customer is adopted only with the own verified email and no other owner", () => {
  assert.equal(mayAdoptStripeCustomer(victimCustomer, ATTACKER, ATTACKER_EMAIL), false)
  assert.equal(mayAdoptStripeCustomer(victimCustomer, ATTACKER, VICTIM_EMAIL), false, "owned by another account")
  assert.equal(mayAdoptStripeCustomer({ email: VICTIM_EMAIL, metadata: {} }, ATTACKER, null), false, "no verified email")
  assert.equal(mayAdoptStripeCustomer({ email: "Me@Example.test", metadata: {} }, ATTACKER, "me@example.test"), true)
  assert.equal(mayAdoptStripeCustomer({ email: "me@example.test", metadata: { discordId: ATTACKER } }, ATTACKER, "me@example.test"), true)
})

test("step 2a: subscription sync does not look up a customer by the contact email", async () => {
  patch(db, "getUserContact", async () => ({ email: VICTIM_EMAIL, phone: null, stripeCustomerId: null }))
  await syncSubscriptionsFromStripe(ATTACKER)
  assert.deepEqual(calls.listedEmails, [])
  assert.deepEqual(calls.upserts, [])
})

test("step 2b: subscriptions that name another account are not synced into this one", async () => {
  patch(db, "getUserContact", async () => ({ email: null, phone: null, stripeCustomerId: "cus_victim" }))
  await syncSubscriptionsFromStripe(ATTACKER)
  assert.deepEqual(calls.upserts, [])
  assert.equal(subscriptionBelongsTo({ discordId: VICTIM }, ATTACKER), false)
  assert.equal(subscriptionBelongsTo({ discordId: ATTACKER }, ATTACKER), true)
  assert.equal(subscriptionBelongsTo({}, ATTACKER), true)
})

test("step 2c: a stored subscription never moves to another account silently", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { subscriptionOwnerChangeRefused } = require("@/lib/db")
  assert.equal(subscriptionOwnerChangeRefused(VICTIM, { discordId: ATTACKER }), true)
  assert.equal(subscriptionOwnerChangeRefused(VICTIM, { discordId: ATTACKER, allowOwnerChange: true }), false)
  assert.equal(subscriptionOwnerChangeRefused(ATTACKER, { discordId: ATTACKER }), false)
  assert.equal(subscriptionOwnerChangeRefused(null, { discordId: ATTACKER }), false)
})

test("step 3: the Stripe webhook does not copy the checkout email into the contact", async () => {
  patch(nextHeaders, "headers", async () => new Headers({ "stripe-signature": signature }))
  const event = {
    id: "evt_test",
    object: "event",
    type: "customer.subscription.updated",
    data: {
      object: {
        id: "sub_attacker",
        object: "subscription",
        customer: "cus_new",
        status: "active",
        metadata: { discordId: ATTACKER, guildId: ATTACKER_GUILD, customerEmail: VICTIM_EMAIL, customerPhone: "+49 170 0000000", tierId: "pro" },
        customer_details: { phone: "+49 170 0000000" },
        items: { data: [{ price: { unit_amount: 1000, recurring: { interval: "month" } } }] },
      },
    },
  }
  const payload = JSON.stringify(event)
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET })
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { POST } = require("@/app/api/webhooks/stripe/route")
  const res = await POST(new NextRequest(new Request("https://vectobeat.example/api/webhooks/stripe", { method: "POST", body: payload })))
  assert.equal(res.status, 200)
  assert.ok(calls.contacts.length > 0, "the webhook did not record the contact")
  for (const contact of calls.contacts) {
    assert.equal(contact.email, undefined)
    // Issue #55: no phone number from Stripe either.
    assert.equal(contact.phone, undefined)
  }
})

test("checkout GET shows a session's name, email and plan only to the account that started it", async () => {
  patch(stripe.checkout.sessions, "retrieve", async (id: string) => ({
    id,
    status: "complete",
    metadata: { discordId: id === "cs_victim" ? VICTIM : ATTACKER },
    customer_details: { email: id === "cs_victim" ? VICTIM_EMAIL : ATTACKER_EMAIL, name: "x" },
    subscription: null,
  }))
  const get = (id: string, session = true) =>
    createCheckoutHandlers({ verifyUser }).GET(
      new NextRequest(
        new Request(`https://vectobeat.example/api/checkout?session_id=${id}`, {
          headers: session ? { authorization: "Bearer attacker-session" } : {},
        }),
      ),
    )
  assert.equal((await get("cs_victim")).status, 404)
  assert.equal((await get("cs_attacker", false)).status, 404)
  const own = await get("cs_attacker")
  assert.equal(own.status, 200)
  assert.equal((await own.json()).customerEmail, ATTACKER_EMAIL)
})
