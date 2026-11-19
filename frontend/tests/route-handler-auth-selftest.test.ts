/**
 * R6-8: the per-handler auth inventory (tests/route-handler-auth.ts) counts
 * only real calls of a guard, follows factories per returned handler and
 * sees `export *`, route.js/route.tsx files and HEAD/OPTIONS handlers.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { exportedHandlers, handlerReachesCheck, ROUTE_FILE } from "./route-handler-auth"

const AUTH_CHECK = /verifyRequestForUser|requireUser\(|requireStaff\(/

const withFiles = (files: Record<string, string>, run: (dir: string) => void) => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), "tests", ".inventory-"))
  try {
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content)
    run(dir)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

test("a guard named only in a comment or a string is not a check", () => {
  withFiles(
    {
      "route.ts": [
        'import { requireUser } from "@/lib/route-guards"',
        "// requireUser(request) is done by the proxy",
        'export async function GET() { const note = "requireUser(request)"; return new Response(note) }',
        "export async function POST(request: Request) { /* requireUser( */ return new Response() }",
      ].join("\n"),
    },
    (dir) => {
      const file = path.join(dir, "route.ts")
      assert.equal(handlerReachesCheck(file, "GET", AUTH_CHECK), false)
      assert.equal(handlerReachesCheck(file, "POST", AUTH_CHECK), false)
    },
  )
})

test("a helper that is only mentioned, not called, does not count", () => {
  withFiles(
    {
      "route.ts": [
        'import { requireUser } from "@/lib/route-guards"',
        "const guarded = async (request: Request) => requireUser(request as never)",
        "export async function GET() { const unused = guarded; return new Response(String(Boolean(unused))) }",
        "export async function PUT(request: Request) { await guarded(request); return new Response() }",
      ].join("\n"),
    },
    (dir) => {
      const file = path.join(dir, "route.ts")
      assert.equal(handlerReachesCheck(file, "GET", AUTH_CHECK), false)
      assert.equal(handlerReachesCheck(file, "PUT", AUTH_CHECK), true)
    },
  )
})

test("a factory is checked per returned handler, including injected guards", () => {
  withFiles(
    {
      "route.ts": [
        'import { verifyRequestForUser } from "@/lib/auth"',
        "type Deps = { verifyUser?: typeof verifyRequestForUser }",
        "export const createHandlers = (deps: Deps = {}) => {",
        "  const verifyUser = deps.verifyUser ?? verifyRequestForUser",
        "  const getHandler = async (request: never) => { await verifyUser(request, 'x'); return new Response() }",
        "  const deleteHandler = async () => new Response()",
        "  return { GET: getHandler, DELETE: deleteHandler }",
        "}",
        "const defaultHandlers = createHandlers()",
        "export const GET = defaultHandlers.GET",
        "export const DELETE = defaultHandlers.DELETE",
        "export const { PATCH } = { PATCH: async () => new Response() }",
      ].join("\n"),
    },
    (dir) => {
      const file = path.join(dir, "route.ts")
      assert.deepEqual(exportedHandlers(file), ["GET", "PATCH", "DELETE"])
      assert.equal(handlerReachesCheck(file, "GET", AUTH_CHECK), true)
      assert.equal(handlerReachesCheck(file, "DELETE", AUTH_CHECK), false, "the unchecked DELETE of a checked factory passed")
      assert.equal(handlerReachesCheck(file, "PATCH", AUTH_CHECK), false)
    },
  )
})

test("handlers from export * and HEAD/OPTIONS are found and checked", () => {
  withFiles(
    {
      "impl.ts": [
        'import { requireStaff } from "@/lib/route-guards"',
        "export async function GET(request: Request) { await requireStaff(request as never); return new Response() }",
        "export async function OPTIONS() { return new Response() }",
      ].join("\n"),
      "route.ts": ['export * from "./impl"', "export async function HEAD() { return new Response() }"].join("\n"),
    },
    (dir) => {
      const file = path.join(dir, "route.ts")
      assert.deepEqual(exportedHandlers(file).sort(), ["GET", "HEAD", "OPTIONS"])
      assert.equal(handlerReachesCheck(file, "GET", AUTH_CHECK), true)
      assert.equal(handlerReachesCheck(file, "OPTIONS", AUTH_CHECK), false)
      assert.equal(handlerReachesCheck(file, "HEAD", AUTH_CHECK), false)
    },
  )
})

test("route files other than route.ts are part of the inventory", () => {
  for (const name of ["route.ts", "route.tsx", "route.js", "route.mjs"]) assert.match(`app/api/x/${name}`, ROUTE_FILE)
  assert.doesNotMatch("app/api/x/helpers.ts", ROUTE_FILE)
})
