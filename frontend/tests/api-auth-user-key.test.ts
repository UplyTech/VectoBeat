import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import { authorizeRequest } from "@/lib/api-auth"

// Stand-in for a valid personal key: user keys are derived from a per-process
// secret, so the test replaces the verifier instead of building one.
const USER_KEY = "vbk_123456789012345678_signature"
const dbExports = db as unknown as { verifyUserApiKey: (key: string, discordId: string) => boolean }
const originalVerify = dbExports.verifyUserApiKey

const request = () =>
  new NextRequest(
    new Request("https://vectobeat.example/api/bot/metrics?discordId=123456789012345678", {
      headers: { host: "vectobeat.example", authorization: `Bearer ${USER_KEY}`, "x-discord-id": "123456789012345678" },
    }),
  )

test.beforeEach(() => {
  dbExports.verifyUserApiKey = (key, discordId) => key === USER_KEY && discordId === "123456789012345678"
})
test.afterEach(() => {
  dbExports.verifyUserApiKey = originalVerify
})

test("a personal user key does not open a service route by default", () => {
  assert.equal(authorizeRequest(request(), ["service-key"]), false)
})

test("a route has to opt in to accept user keys", () => {
  assert.equal(authorizeRequest(request(), ["service-key"], { allowUserApiKey: true }), true)
})

test("the service key keeps working without the option", () => {
  const req = new NextRequest(
    new Request("https://vectobeat.example/api/bot/metrics", { headers: { authorization: "Bearer service-key" } }),
  )
  assert.equal(authorizeRequest(req, ["service-key"]), true)
})

test("no route in the app opts in today", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const root = path.resolve(__dirname, "..")
  const files: string[] = []
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full)
    }
  }
  walk(path.join(root, "app"))
  walk(path.join(root, "pages"))
  const optedIn = files.filter((file) => /allowUserApiKey:\s*true/.test(fs.readFileSync(file, "utf8")))
  assert.deepEqual(optedIn, [])
})
