/** A session ends a week after the sign-in, like its cookie, even if somebody keeps using a copy of the token. */
import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"

const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db")
const DAY = 86_400_000

test("a session older than a week is over, however busy it is", async () => {
  const row = (days: number, hash: string): Row => ({ id: hash, discordId: "1", sessionHash: hash, revokedAt: null, twoFactorPending: false, createdAt: new Date(Date.now() - days * DAY), lastActive: new Date() })
  const before = prismaModule.getPrismaClient
  prismaModule.getPrismaClient = () => createFakePrisma({ userSession: [row(6.9, "young"), row(7.1, "old")] })
  try {
    assert.equal(await db.resolveSessionState("1", "young"), "active")
    assert.equal(await db.resolveSessionState("1", "old"), null)
    assert.equal(await db.getSessionByHash("young"), "1")
    assert.equal(await db.getSessionByHash("old"), null)
  } finally {
    prismaModule.getPrismaClient = before
  }
})
