import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { CENTRAL_ROUTES } from "./support/uplytech-central"

test("the description of the interface names the same addresses and rights as the code", () => {
  const file = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "..", "docs", "central-api.openapi.json"), "utf8"))
  const described = Object.entries(file.paths as Record<string, Record<string, any>>).flatMap(([address, methods]) =>
    Object.entries(methods).filter(([method]) => method !== "parameters").map(([method, entry]) => `${method.toUpperCase()} ${address} ${entry["x-scope"]}`))
  assert.deepEqual(described.sort(), CENTRAL_ROUTES.map((route) => `${route.method} ${route.path} ${route.scope}`).sort())
})
