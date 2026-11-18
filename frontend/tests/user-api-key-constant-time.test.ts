/**
 * verifyUserApiKey compares the presented user key with the derived one
 * through matchesSecret (constant time), never with === or !==.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import * as apiAuth from "@/lib/api-auth"
import { getUserApiKey, verifyUserApiKey } from "@/lib/db"

const authExports = apiAuth as unknown as Record<string, unknown>
const original = apiAuth.matchesSecret

test("verifyUserApiKey uses matchesSecret and no direct comparison", () => {
  const source = fs.readFileSync("lib/db.ts", "utf8")
  const start = source.indexOf("export const verifyUserApiKey")
  const body = source.slice(start, source.indexOf("\n}\n", start))
  assert.ok(body.includes("matchesSecret("), "verifyUserApiKey does not call matchesSecret")
  assert.ok(!/[!=]==\s*apiKey\b|\bapiKey\s*[!=]==|\bexpected\s*[!=]==|[!=]==\s*expected\b/.test(body), "verifyUserApiKey still compares the key with === or !==")
})

test("verifyUserApiKey accepts the derived key and rejects a changed signature", async () => {
  let calls = 0
  authExports.matchesSecret = (token: string, secrets: string[]) => {
    calls += 1
    return original(token, secrets)
  }
  try {
    const discordId = "123456789012345678"
    const key = await getUserApiKey(discordId)
    assert.ok(key, "no user key derived")
    assert.equal(verifyUserApiKey(key, discordId), true)
    const last = key.slice(-1)
    const tampered = key.slice(0, -1) + (last === "a" ? "b" : "a")
    assert.equal(verifyUserApiKey(tampered, discordId), false)
    assert.equal(verifyUserApiKey(key, "999999999999999999"), false)
    assert.ok(calls >= 2, `matchesSecret was called ${calls} times`)
  } finally {
    authExports.matchesSecret = original
  }
})
