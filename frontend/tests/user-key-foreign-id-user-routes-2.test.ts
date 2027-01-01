import test from "node:test"
import assert from "node:assert/strict"
import { PAGES_ROUTES, PUBLIC_PAGES, callPagesHandler, REFUSED } from "./support/user-key-foreign-id-user-routes"

for (const file of PAGES_ROUTES) {
  if (file in PUBLIC_PAGES) continue
  test(`${file}: the attacker's user key is refused`, async () => {
    for (const method of ["GET", "POST"]) {
      const status = await callPagesHandler(file, method)
      assert.ok(REFUSED.includes(status), `${method} expected a refusal, got ${status}`)
    }
  })
}
