/**
 * Security review F10: a sign-in never takes over another session because
 * the shortened IP and the browser string match. Fake Prisma, no network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"

process.env.DATABASE_URL = process.env.DATABASE_URL || "mysql://test:test@127.0.0.1:1/none"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const tables: Record<string, Row[]> = { userSession: [] }
const fake = createFakePrisma(tables)
prismaModule.getPrismaClient = () => fake
const { recordLoginSession } = require("@/lib/db") as typeof import("@/lib/db")
/* eslint-enable @typescript-eslint/no-require-imports */

test("two sign-ins from the same network and browser get two sessions", async () => {
  const shared = { userAgent: "Mozilla/5.0 Firefox/140.0", ipAddress: "203.0.113.17" }
  const first = await recordLoginSession({ discordId: "111111111111111111", sessionHash: "hash-a", ...shared })
  const second = await recordLoginSession({
    discordId: "111111111111111111",
    sessionHash: "hash-b",
    ...shared,
    ipAddress: "203.0.113.99",
  })
  assert.equal(first.isNew, true)
  assert.equal(second.isNew, true)
  assert.notEqual(first.sessionId, second.sessionId)
  assert.equal(tables.userSession.length, 2)
  assert.deepEqual(
    tables.userSession.map((row) => [row.sessionHash, row.ipAddress]),
    [
      ["hash-a", "203.0.113.0"],
      ["hash-b", "203.0.113.0"],
    ],
  )
})
