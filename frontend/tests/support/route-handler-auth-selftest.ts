/** What the tests "route-handler-auth-selftest" share. */
import fs from "node:fs"
import path from "node:path"
import { type GuardSpec } from "../route-handler-auth"

// Guards count only when imported from these modules (R7b-3).
export const AUTH_CHECK: GuardSpec[] = [
  { module: "@/lib/auth", name: "verifyRequestForUser" },
  { module: "@/lib/route-guards", name: "requireUser" },
  { module: "@/lib/route-guards", name: "requireStaff" },
  { module: "@/lib/route-guards", name: "requireTeam" },
  { module: "@/lib/stripe", name: "stripe.webhooks.constructEvent", throws: true },
]

export const withFiles = (files: Record<string, string>, run: (dir: string) => void) => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), "tests", ".inventory-"))
  try {
    for (const [name, content] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), content)
    run(dir)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

// R7-5: the four ways the R6-8 inventory could be fooled.
export const deceptions: Record<string, string[]> = {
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

// R7b-3: four more deceptions from the second review.
export const moreDeceptions: Record<string, Record<string, string>> = {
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

// R7c-1: the exit must belong to the failed check.
export const lastDeceptions: Record<string, string[]> = {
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
