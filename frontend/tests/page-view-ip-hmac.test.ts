/**
 * Issue #55 (Folgeauftrag): the page-view statistics store an HMAC of the IP
 * address with a secret key from the environment, not an unsalted SHA-256
 * that anyone can reverse by hashing all IPv4 addresses.
 */
import test from "node:test"
import assert from "node:assert/strict"
import crypto from "crypto"
import { createFakePrisma, type Row } from "./fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db")
/* eslint-enable @typescript-eslint/no-require-imports */

const IP = "203.0.113.7"
let tables: Record<string, Row[]>
const original = prismaModule.getPrismaClient
const originalSecret = process.env.PAGEVIEW_IP_HMAC_SECRET

test.beforeEach(() => {
  tables = { sitePageView: [] }
  prismaModule.getPrismaClient = () => createFakePrisma(tables)
})
test.afterEach(() => {
  prismaModule.getPrismaClient = original
  if (originalSecret === undefined) delete process.env.PAGEVIEW_IP_HMAC_SECRET
  else process.env.PAGEVIEW_IP_HMAC_SECRET = originalSecret
})

test("the IP is stored as HMAC-SHA256 with the key from PAGEVIEW_IP_HMAC_SECRET", async () => {
  process.env.PAGEVIEW_IP_HMAC_SECRET = "test-key-only-for-this-test"
  await db.recordSitePageView({ path: "/", ip: IP })
  const [row] = tables.sitePageView
  const expected = crypto.createHmac("sha256", "test-key-only-for-this-test").update(IP).digest("hex")
  assert.equal(row.ipHash, expected)
  assert.notEqual(row.ipHash, crypto.createHash("sha256").update(IP).digest("hex"))
})

test("without a key no IP value is stored at all", async () => {
  delete process.env.PAGEVIEW_IP_HMAC_SECRET
  await db.recordSitePageView({ path: "/", ip: IP })
  const [row] = tables.sitePageView
  assert.equal(row.path, "/")
  assert.equal(row.ipHash, null)
})

test(".env.example lists the key without a value", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const example = fs.readFileSync(path.join(process.cwd(), "..", ".env.example"), "utf8")
  assert.match(example, /^PAGEVIEW_IP_HMAC_SECRET=$/m)
  assert.match(example, /^RETENTION_JOBS_DISABLED=$/m)
})
