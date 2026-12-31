/**
 * R6-8: the per-handler auth inventory (tests/route-handler-auth.ts) counts
 * only real calls of a guard, follows factories per returned handler and
 * sees `export *`, route.js/route.tsx files and HEAD/OPTIONS handlers.
 * R7-5/R7b-3: a guard counts only when imported from a fixed guard module,
 * called in code that can run, and a failed check ends the handler early
 * (return or throw in the branch, or in the catch for a throwing guard).
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { exportedHandlers, handlerReachesCheck, ROUTE_FILE, type GuardSpec } from "./route-handler-auth"

// Guards count only when imported from these modules (R7b-3).
const AUTH_CHECK: GuardSpec[] = [
  { module: "@/lib/auth", name: "verifyRequestForUser" },
  { module: "@/lib/route-guards", name: "requireUser" },
  { module: "@/lib/route-guards", name: "requireStaff" },
  { module: "@/lib/route-guards", name: "requireTeam" },
  { module: "@/lib/stripe", name: "stripe.webhooks.constructEvent", throws: true },
]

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
        "export async function PUT(request: Request) { const g = await guarded(request); if (!g.ok) return g.response; return new Response() }",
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
        "  const getHandler = async (request: never) => { const auth = await verifyUser(request, 'x'); if (!auth.valid) return new Response(null, { status: 401 }); return new Response() }",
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
        "export async function GET(request: Request) { const g = await requireStaff(request as never); if (!g.ok) return g.response; return new Response() }",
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

// R7-5: the four ways the R6-8 inventory could be fooled.
const deceptions: Record<string, string[]> = {
  "a dead branch": [
    'import { requireUser } from "@/lib/route-guards"',
    "export async function GET(request: Request) {",
    '  if (false) await requireUser(request as never, "x")',
    '  return new Response("secret")',
    "}",
  ],
  "a function that is never called": [
    'import { requireUser } from "@/lib/route-guards"',
    "export async function GET(request: Request) {",
    '  const never = () => requireUser(request as never, "x")',
    '  return new Response("secret")',
    "}",
  ],
  "an ignored result": [
    'import { requireUser } from "@/lib/route-guards"',
    "export async function GET(request: Request) {",
    '  await requireUser(request as never, "x")',
    '  return new Response("secret")',
    "}",
  ],
  "a local no-op with the guard's name": [
    "const requireUser = async (..._args: unknown[]) => ({ ok: true })",
    "export async function GET(request: Request) {",
    '  const guard = await requireUser(request, "x")',
    "  if (!guard.ok) return new Response(null, { status: 401 })",
    '  return new Response("secret")',
    "}",
  ],
}

for (const [name, lines] of Object.entries(deceptions)) {
  test(`R7-5: ${name} is not a check`, () => {
    withFiles({ "route.ts": lines.join("\n") }, (dir) => {
      assert.equal(handlerReachesCheck(path.join(dir, "route.ts"), "GET", AUTH_CHECK), false)
    })
  })
}

test("R7-5: an imported guard whose result decides the response is a check", () => {
  withFiles(
    {
      "route.ts": [
        'import { requireUser } from "@/lib/route-guards"',
        'import { verifyRequestForUser } from "@/lib/auth"',
        "const ensure = async (request: Request) => requireUser(request as never)",
        "export async function GET(request: Request) {",
        "  const guard = await requireUser(request as never)",
        "  if (!guard.ok) return guard.response",
        '  return new Response("ok")',
        "}",
        "export async function POST(request: Request) {",
        "  try {",
        "    if (!(await verifyRequestForUser(request as never, 'x')).valid) return new Response(null, { status: 401 })",
        "  } catch {}",
        '  return new Response("ok")',
        "}",
        "export async function PUT(request: Request) {",
        "  const result = await ensure(request)",
        "  if (!result.ok) return result.response",
        '  return new Response("ok")',
        "}",
        "export async function PATCH(request: Request) {",
        "  await ensure(request)",
        '  return new Response("ok")',
        "}",
      ].join("\n"),
    },
    (dir) => {
      const file = path.join(dir, "route.ts")
      assert.equal(handlerReachesCheck(file, "GET", AUTH_CHECK), true)
      assert.equal(handlerReachesCheck(file, "POST", AUTH_CHECK), true)
      assert.equal(handlerReachesCheck(file, "PUT", AUTH_CHECK), true, "a helper returning the guard result, checked by the handler")
      assert.equal(handlerReachesCheck(file, "PATCH", AUTH_CHECK), false, "a helper returning the guard result, ignored by the handler")
    },
  )
})

// R7b-3: four more deceptions from the second review.
const moreDeceptions: Record<string, Record<string, string>> = {
  "a guard name imported from another module": {
    "noop.ts": "export const requireUser = async (..._args: unknown[]) => ({ ok: true, response: null })",
    "route.ts": [
      'import { requireUser } from "./noop"',
      "export async function GET(request: Request) {",
      "  const g = await requireUser(request)",
      "  if (!g.ok) return g.response",
      '  return new Response("secret")',
      "}",
    ].join("\n"),
  },
  "a foreign function imported under a guard name": {
    "route.ts": [
      'import { identity as requireStaff } from "lodash"',
      "export async function GET(request: Request) {",
      "  const g: any = await requireStaff({ ok: true })",
      "  if (!g.ok) return g.response",
      '  return new Response("secret")',
      "}",
    ].join("\n"),
  },
  "crypto verify outside the route it is allowed for": {
    "route.ts": [
      'import { verify } from "node:crypto"',
      "export async function GET(request: Request) {",
      '  const ok = verify(null, Buffer.from("a"), "k", Buffer.from("s"))',
      '  if (!ok) return new Response("no", { status: 401 })',
      '  return new Response("secret")',
      "}",
    ].join("\n"),
  },
  "a failed check that only logs": {
    "route.ts": [
      'import { requireUser } from "@/lib/route-guards"',
      "export async function GET(request: Request) {",
      '  const g = await requireUser(request as never, "x")',
      '  if (!g.ok) console.log("denied")',
      '  return new Response("secret")',
      "}",
    ].join("\n"),
  },
}

for (const [name, files] of Object.entries(moreDeceptions)) {
  test(`R7b-3: ${name} is not a check`, () => {
    withFiles(files, (dir) => {
      const guards: GuardSpec[] = [...AUTH_CHECK, { module: "crypto", name: "verify", onlyIn: ["app/api/discord/interactions/route.ts"] }]
      assert.equal(handlerReachesCheck(path.join(dir, "route.ts"), "GET", guards), false)
    })
  })
}

// R7c-1: the exit must belong to the failed check.
const lastDeceptions: Record<string, string[]> = {
  "a return only after a passed check": [
    '  const g = await requireUser(request as never, "x")',
    '  if (g.ok) return new Response("secret for you")',
    '  return new Response("secret for all")',
  ],
  "a negated comparison the wrong way round": [
    '  const g = await requireUser(request as never, "x")',
    '  if (g.ok !== false) return new Response("secret for you")',
    '  return new Response("secret for all")',
  ],
  "a throw that is caught again": [
    "  try {",
    '    const g = await requireUser(request as never, "x")',
    '    if (!g.ok) throw new Error("no")',
    '  } catch { console.log("no") }',
    '  return new Response("secret")',
  ],
  "a return inside a function in the branch": [
    '  const g = await requireUser(request as never, "x")',
    '  if (!g.ok) { const refuse = () => { return new Response(null, { status: 401 }) }; console.log(refuse) }',
    '  return new Response("secret")',
  ],
}

for (const [name, lines] of Object.entries(lastDeceptions)) {
  test(`R7c-1: ${name} is not a check`, () => {
    const source = ['import { requireUser } from "@/lib/route-guards"', "export async function GET(request: Request) {", ...lines, "}"].join("\n")
    withFiles({ "route.ts": source }, (dir) => assert.equal(handlerReachesCheck(path.join(dir, "route.ts"), "GET", AUTH_CHECK), false))
  })
}

test("R7c-1: refusals written the other way round still count", () => {
  const bodies = [
    '  if ((await requireUser(request as never, "x")).ok) return new Response("ok")\n  return new Response(null, { status: 401 })',
    '  const g = await requireUser(request as never, "x")\n  if (g.ok) { console.log("fine") } else { return g.response }\n  return new Response("ok")',
    '  try {\n    const g = await requireUser(request as never, "x")\n    if (g.ok === false) throw new Error("no")\n  } catch { return new Response(null, { status: 401 }) }\n  return new Response("ok")',
  ]
  for (const body of bodies) {
    const source = `import { requireUser } from "@/lib/route-guards"\nexport async function GET(request: Request) {\n${body}\n}`
    withFiles({ "route.ts": source }, (dir) => assert.equal(handlerReachesCheck(path.join(dir, "route.ts"), "GET", AUTH_CHECK), true, body))
  }
})

test("R7b-3: allowed exceptions and throwing guards still count", () => {
  withFiles(
    {
      "route.ts": [
        'import { verify } from "crypto"',
        'import { stripe } from "@/lib/stripe"',
        "export async function GET(request: Request) {",
        '  if (!verify(null, Buffer.from("a"), "k", Buffer.from("s"))) return new Response(null, { status: 401 })',
        '  return new Response("ok")',
        "}",
        "export async function POST(request: Request) {",
        "  let event",
        "  try {",
        '    event = stripe.webhooks.constructEvent("body", "sig", "secret")',
        "  } catch {",
        "    return new Response(null, { status: 400 })",
        "  }",
        "  return new Response(String(event))",
        "}",
        "export async function PUT(request: Request) {",
        "  try {",
        '    stripe.webhooks.constructEvent("body", "sig", "secret")',
        "  } catch {",
        '    console.log("bad signature")',
        "  }",
        '  return new Response("ok")',
        "}",
      ].join("\n"),
    },
    (dir) => {
      const file = path.join(dir, "route.ts")
      const relative = path.relative(process.cwd(), file).split(path.sep).join("/")
      const guards: GuardSpec[] = [...AUTH_CHECK, { module: "crypto", name: "verify", onlyIn: [relative] }]
      assert.equal(handlerReachesCheck(file, "GET", guards), true, "crypto verify in its allowed route")
      assert.equal(handlerReachesCheck(file, "POST", guards), true, "a throwing guard whose catch returns")
      assert.equal(handlerReachesCheck(file, "PUT", guards), false, "a throwing guard whose catch only logs")
    },
  )
})

test("route files other than route.ts are part of the inventory", () => {
  for (const name of ["route.ts", "route.tsx", "route.js", "route.mjs"]) assert.match(`app/api/x/${name}`, ROUTE_FILE)
  assert.doesNotMatch("app/api/x/helpers.ts", ROUTE_FILE)
})
