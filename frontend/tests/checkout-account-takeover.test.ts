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
import { sourceOf } from "./sources"
import { checkout, ATTACKER, VICTIM_EMAIL, ATTACKER_GUILD, calls, VICTIM, VICTIM_GUILD, patch, stripe, ATTACKER_EMAIL } from "./support/checkout-account-takeover"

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
   
  const { EARLY_START_COPY } = require("@/lib/legal/checkout")
  const fs = require("node:fs") as typeof import("node:fs")
  const path = require("node:path") as typeof import("node:path")
   
  assert.match(EARLY_START_COPY.de.label, /vor Ablauf der Widerrufsfrist mit der Leistung beginnt/)
  assert.match(EARLY_START_COPY.de.label, /Wertersatz/)
  assert.match(EARLY_START_COPY.de.required, /\bdu\b/)
  assert.match(EARLY_START_COPY.en.label, /before the withdrawal period ends/)
  assert.match(EARLY_START_COPY.en.label, /compensation/)
  const plans = sourceOf("components", "plans.tsx")
  assert.match(plans, /earlyStartConfirmed: true/)
  assert.match(plans, /if \(!earlyStart\) return setError\(early\.required\)/)
})
