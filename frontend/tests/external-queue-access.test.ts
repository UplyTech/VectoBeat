import test from "node:test"
import assert from "node:assert/strict"
import { hasPlanAccess } from "@/app/api/external/queue/route"
import { isExpiredToken } from "@/lib/api-scopes"

test("queue snapshot API follows plan capabilities", () => {
  assert.equal(hasPlanAccess("free"), false)
  assert.equal(hasPlanAccess("starter"), true)
  assert.equal(hasPlanAccess("pro"), true)
  assert.equal(hasPlanAccess("enterprise"), true)
})

test("a token that has run out is refused", () => {
  const now = Date.parse("2026-12-27T12:00:00Z")
  assert.equal(isExpiredToken({ expiresAt: "2026-12-27T11:59:00Z" }, now), true)
  assert.equal(isExpiredToken({ expiresAt: "2026-12-27T12:01:00Z" }, now), false)
  assert.equal(isExpiredToken({ expiresAt: "soon" }, now), true)
  assert.equal(isExpiredToken({ expiresAt: null }, now), false)
})
