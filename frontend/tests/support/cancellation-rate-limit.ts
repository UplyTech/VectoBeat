/** What the tests "cancellation-rate-limit" share. */


globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

// The Stripe SDK uses node:http(s), not fetch: block that too.
 
for (const mod of [require("node:https"), require("node:http")]) {
  mod.request = () => {
    throw new Error("network access is disabled in this test")
  }
}

export const T0 = 1_800_000_000_000
