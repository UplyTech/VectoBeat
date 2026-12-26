/** Only Starter and Pro go through Stripe checkout. Enterprise is sold on request. */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"

process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || "sk_test_placeholder_for_tests"

/* eslint-disable @typescript-eslint/no-require-imports */
const { createCheckoutHandlers } = require("@/app/api/checkout/route")
/* eslint-enable @typescript-eslint/no-require-imports */

const checkout = async (tierId: string) => {
  let asked = false
  const { POST } = createCheckoutHandlers({
    verifyUser: async () => {
      asked = true
      return { valid: false, token: null, sessionHash: null, user: null } as never
    },
  })
  const response = await POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/checkout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tierId, customerEmail: "mila@example.test", discordId: "1", ageConfirmed: true }),
      }),
    ),
  )
  return { status: response.status, error: (await response.json()).error, asked }
}

test("enterprise and free never reach Stripe checkout", async () => {
  for (const tier of ["enterprise", "free"]) {
    assert.deepEqual(await checkout(tier), { status: 400, error: "tier_not_self_service", asked: false })
  }
})

test("retired and unknown plans are refused", async () => {
  for (const tier of ["growth", "scale", "gold"]) {
    assert.deepEqual(await checkout(tier), { status: 400, error: "Unknown tier selected", asked: false })
  }
})

test("starter and pro continue to the account check", async () => {
  for (const tier of ["starter", "pro"]) {
    assert.deepEqual(await checkout(tier), { status: 401, error: "unauthorized", asked: true })
  }
})
