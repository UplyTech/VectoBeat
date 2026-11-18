/**
 * R5-7: a new Stripe customer gets only the account's verified email. An
 * address typed into a form (checkout, export, admin) never becomes the
 * customer's email, so receipts do not go to someone else's mailbox.
 * Stripe and the database are stubbed; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import https from "node:https"
import http from "node:http"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: any }
const { ensureStripeCustomerForUser } = require("@/lib/stripe-customers")
/* eslint-enable @typescript-eslint/no-require-imports */

const USER = "111111111111111111"
const created: Array<Record<string, unknown>> = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
test.beforeEach(() => {
  created.length = 0
  patch(db, "getUserContact", async () => null)
  patch(db, "upsertUserContact", async () => undefined)
  patch(stripe.customers, "list", async () => ({ data: [] }))
  patch(stripe.customers, "create", async (params: Record<string, unknown>) => {
    created.push(params)
    return { id: "cus_new", email: params.email ?? null, phone: null, name: null, metadata: params.metadata }
  })
  patch(stripe.customers, "update", async (id: string) => ({ id, metadata: { discordId: USER } }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

test("a typed email is not given to a new customer when the account has a verified one", async () => {
  const id = await ensureStripeCustomerForUser({
    discordId: USER,
    email: "someone-else@example.test",
    verifiedEmail: "owner@example.test",
  })
  assert.equal(id, "cus_new")
  assert.equal(created.length, 1)
  assert.equal(created[0].email, "owner@example.test")
})

test("without a verified email the new customer has no email at all", async () => {
  await ensureStripeCustomerForUser({ discordId: USER, email: "someone-else@example.test", verifiedEmail: null })
  assert.equal(created.length, 1)
  assert.equal(created[0].email, undefined)
})

test("the verified email is looked up from the profile when not passed", async () => {
  patch(db, "getStoredUserProfile", async () => ({ id: USER, email: "profile@example.test" }))
  await ensureStripeCustomerForUser({ discordId: USER, email: "typed@example.test" })
  assert.equal(created[0].email, "profile@example.test")
})
