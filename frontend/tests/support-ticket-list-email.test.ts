/**
 * GET /api/support-tickets lists tickets by email. A signed-in user may only
 * list tickets for their own addresses, not pick any email in the query.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"

const USER = "111111111111111111"
const KEY = `vbk_${USER}_signature`

type Patchable = Record<string, unknown>
const dbExports = db as unknown as Patchable
const originals: Array<[string, unknown]> = []
const patch = (name: string, value: unknown) => {
  originals.push([name, dbExports[name]])
  dbExports[name] = value
}

const listed: string[] = []
test.beforeEach(() => {
  listed.length = 0
  patch("verifyUserApiKey", (key: string, id: string) => key === KEY && id === USER)
  patch("getStoredUserProfile", async (id: string) => ({ id, email: "profile@example.test", guilds: [] }))
  patch("getUserContact", async () => ({ email: "contact@example.test", phone: null, stripeCustomerId: null }))
  patch("listContactMessagesByEmail", async (email: string) => {
    listed.push(email)
    return []
  })
})
test.afterEach(() => {
  while (originals.length) {
    const [name, value] = originals.pop()!
    dbExports[name] = value
  }
})

const get = (query: string) =>
  new NextRequest(
    new Request(`https://vectobeat.example/api/support-tickets?discordId=${USER}${query}`, {
      headers: { authorization: `Bearer ${KEY}` },
    }),
  )

// eslint-disable-next-line @typescript-eslint/no-require-imports
const route = () => require("@/app/api/support-tickets/route")

test("ticket list refuses a foreign email", async () => {
  const res = await route().GET(get("&email=victim@example.test"))
  assert.equal(res.status, 403)
  assert.deepEqual(listed, [])
})

test("ticket list accepts the caller's own addresses", async () => {
  assert.equal((await route().GET(get(""))).status, 200)
  assert.equal((await route().GET(get("&email=Profile@Example.test"))).status, 200)
  assert.deepEqual(listed, ["contact@example.test", "profile@example.test"])
})
