/**
 * useAccountApi.updatePreferences against the real route: /api/preferences
 * has only GET and PUT and reads `{ discordId, ...updates }`. The hook sent
 * POST with the fields nested under `preferences`, so nothing was saved.
 * The request the hook builds is replayed against the route handler.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { NextRequest } from "next/server"

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const hook = require("@/hooks/useAccountApi") as typeof import("@/hooks/useAccountApi")
const route = require("@/app/api/preferences/route") as Record<string, unknown>
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "111111111111111111"
const KEY = `vbk_${OWNER}_signature`

test("updatePreferences sends a PUT the preferences route accepts and stores", async () => {
  const saved: Array<Record<string, unknown>> = []
  const originals = {
    fetch: globalThis.fetch,
    verify: db.verifyUserApiKey,
    profile: db.getStoredUserProfile,
    update: db.updateUserPreferences,
  }
  db.verifyUserApiKey = (key: string, id: string) => key === KEY && id === OWNER
  db.getStoredUserProfile = async (id: string) => ({ id, guilds: [] })
  db.updateUserPreferences = async (_id: string, updates: Record<string, unknown>) => {
    saved.push(updates)
    return updates
  }
  let status = 0
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = init?.method ?? "GET"
    const handler = route[method] as ((req: NextRequest) => Promise<Response>) | undefined
    if (!handler) {
      status = 405
      return new Response("method not allowed", { status: 405 })
    }
    const headers = new Headers(init?.headers)
    headers.set("authorization", `Bearer ${KEY}`)
    const response = await handler(
      new NextRequest(new Request(new URL(String(input), "https://vectobeat.example"), { method, headers, body: init?.body })),
    )
    status = response.status
    return response
  }) as typeof fetch
  try {
    await hook.updatePreferencesRequest(OWNER, { preferredLanguage: "de", weeklyDigest: true })
  } finally {
    globalThis.fetch = originals.fetch
    db.verifyUserApiKey = originals.verify
    db.getStoredUserProfile = originals.profile
    db.updateUserPreferences = originals.update
  }
  assert.equal(status, 200)
  assert.deepEqual(saved, [{ preferredLanguage: "de", weeklyDigest: true }])
})

test("the hook's updatePreferences goes through that request, not a POST", () => {
  const source = fs.readFileSync("hooks/useAccountApi.ts", "utf8")
  const start = source.indexOf("const updatePreferences = useCallback(")
  const body = source.slice(start, source.indexOf("\n  )", start))
  assert.ok(body.includes("updatePreferencesRequest("), "updatePreferences does not use updatePreferencesRequest")
  assert.ok(!body.includes("'POST'") && !body.includes('"POST"'), "updatePreferences still sends POST")
})
