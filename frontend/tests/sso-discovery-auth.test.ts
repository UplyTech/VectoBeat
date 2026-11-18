/**
 * R5-8: GET /api/auth/sso?domain= told anyone which domains have enterprise
 * SSO (customer enumeration). No login flow uses it (the only login is
 * Discord OAuth, the ACS POST answers 501), so it is not public any more:
 * a session is required, and only a caller with access to the guild that
 * owns the domain sees its SSO settings. Everyone else gets the same 404 as
 * for an unknown domain.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const sso = require("@/app/api/auth/sso/route") as { GET: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const OWNER = "111111111111111111"
const STRANGER = "222222222222222222"
const GUILD = "555555555555555555"
const keyFor = (id: string) => `vbk_${id}_signature`

const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
test.beforeEach(() => {
  patch(db, "verifyUserApiKey", (key: string, id: string) => key === keyFor(id))
  patch(db, "getStoredUserProfile", async (id: string) => ({
    id,
    guilds: id === OWNER ? [{ id: GUILD, name: "Owner guild", isAdmin: true }] : [],
  }))
  patch(db, "getUserSubscriptions", async () => [])
  patch(prismaModule, "getPrismaClient", () => ({
    enterpriseSetting: {
      findUnique: async ({ where }: { where: { domain: string } }) =>
        where.domain === "customer.example"
          ? { guildId: GUILD, domain: "customer.example", ssoEnabled: true, ssoProvider: "saml", ssoConfig: { idp_url: "https://idp.customer.example/sso", secret: "x" }, branding: null }
          : null,
    },
  }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const get = (domain: string, caller?: string) =>
  sso.GET(
    new NextRequest(
      new Request(`https://vectobeat.example/api/auth/sso?domain=${domain}`, {
        headers: caller ? { authorization: `Bearer ${keyFor(caller)}`, cookie: `discord_user_id=${caller}` } : {},
      }),
    ),
  )

test("without a session the domain lookup is refused", async () => {
  assert.equal((await get("customer.example")).status, 401)
  assert.equal((await get("unknown.example")).status, 401)
})

test("a caller without access to the owning guild cannot tell a configured domain from an unknown one", async () => {
  const configured = await get("customer.example", STRANGER)
  const unknown = await get("unknown.example", STRANGER)
  assert.equal(configured.status, 404)
  assert.equal(unknown.status, 404)
  assert.deepEqual(await configured.json(), await unknown.json())
})

test("the guild's admin sees only the public SSO settings", async () => {
  const res = await get("customer.example", OWNER)
  assert.equal(res.status, 200)
  const body = (await res.json()) as Record<string, unknown>
  assert.equal(body.sso_enabled, true)
  assert.equal(body.idp_url, "https://idp.customer.example/sso")
  assert.ok(!JSON.stringify(body).includes("secret"))
})
