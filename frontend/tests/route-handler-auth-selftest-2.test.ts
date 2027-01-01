import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import { handlerReachesCheck, ROUTE_FILE, type GuardSpec } from "./route-handler-auth"
import { withFiles, AUTH_CHECK, moreDeceptions, lastDeceptions } from "./support/route-handler-auth-selftest"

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

for (const [name, files] of Object.entries(moreDeceptions)) {
  test(`R7b-3: ${name} is not a check`, () => {
    withFiles(files, (dir) => {
      const guards: GuardSpec[] = [...AUTH_CHECK, { module: "crypto", name: "verify", onlyIn: ["app/api/discord/interactions/route.ts"] }]
      assert.equal(handlerReachesCheck(path.join(dir, "route.ts"), "GET", guards), false)
    })
  })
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
