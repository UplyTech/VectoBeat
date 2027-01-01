/** What the tests "contract-cancellation" share. */
import path from "node:path"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

// The Stripe SDK uses node:http(s), not fetch: block that too.
 
for (const mod of [require("node:https"), require("node:http")]) {
  mod.request = () => {
    throw new Error("network access is disabled in this test")
  }
}

export const root = path.join(__dirname, "..", "..")

export const VALID = {
  name: "Erika Muster",
  email: "Erika@Example.test",
  discordId: "565656565656565656",
  contract: "Pro für Server Musikzimmer",
  kind: "ordinary",
  endAt: "earliest",
  language: "de",
}
