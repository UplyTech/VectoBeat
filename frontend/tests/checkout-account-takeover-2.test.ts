import test from "node:test"
import assert from "node:assert/strict"
import {
  patch, stripe, checkout, ATTACKER, ATTACKER_EMAIL, ATTACKER_GUILD, orderFormProps, calls, mayAdoptStripeCustomer,
  victimCustomer, VICTIM_EMAIL, db, syncSubscriptionsFromStripe, subscriptionBelongsTo, VICTIM,
} from "./support/checkout-account-takeover"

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
   
  const { OrderForm } = require("@/components/plans")
  const { createElement } = require("react") as typeof import("react")
  const { renderToStaticMarkup } = require("react-dom/server") as typeof import("react-dom/server")
  const { terms } = require("@/lib/legal/terms")
  const { documentText, listOpenPlaceholders } = require("@/lib/legal/types")
   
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
   
  const { OrderForm } = require("@/components/plans")
  const { createElement } = require("react") as typeof import("react")
  const { renderToStaticMarkup } = require("react-dom/server") as typeof import("react-dom/server")
  const { checkoutTermsNotice } = require("@/lib/legal/checkout")
   
  const show = (yearly: boolean) => renderToStaticMarkup(createElement(OrderForm, orderFormProps(yearly)))
  assert.ok(show(false).includes(checkoutTermsNotice("de", "monthly")))
  assert.ok(show(true).includes(checkoutTermsNotice("de", "yearly")))
})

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
   
  const { subscriptionOwnerChangeRefused } = require("@/lib/db")
  assert.equal(subscriptionOwnerChangeRefused(VICTIM, { discordId: ATTACKER }), true)
  assert.equal(subscriptionOwnerChangeRefused(VICTIM, { discordId: ATTACKER, allowOwnerChange: true }), false)
  assert.equal(subscriptionOwnerChangeRefused(ATTACKER, { discordId: ATTACKER }), false)
  assert.equal(subscriptionOwnerChangeRefused(null, { discordId: ATTACKER }), false)
})
