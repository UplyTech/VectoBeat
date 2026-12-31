/** The second copy of playlists and server settings (lib/bot-records.ts): what may be stored, and that a failure never looks like "nothing there". */
import test from "node:test"
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { NextRequest } from "next/server"
import { answerBot, listRecords, readRecords, writeRecords } from "@/lib/bot-records"
import { CommunityError } from "@/lib/community/core"
import { createFakePrisma, type Row } from "./fake-prisma"

const keys = require("@/lib/db") as Record<string, unknown>
const world = () => {
  const tables: Record<string, Row[]> = {}
  return { tables, db: createFakePrisma(tables) as Record<string, any> }
}

test("a playlist is written, listed with its digest, read and deleted", async () => {
  const { tables, db } = world()
  const value = '{"tracks": ["Café"]}'
  await writeRecords([{ key: "playlist:123:Freitag: Café", kind: "string", value }, { key: "panel:options:123", kind: "hash", value: '{"a": "1"}' }], db)
  assert.deepEqual(new Map((await listRecords(null, db)).index as Array<[string, string]>).get("playlist:123:Freitag: Café"), createHash("sha256").update(value).digest("hex"))
  assert.deepEqual((await readRecords(["playlist:123:Freitag: Café", "playlist:123:other"], db)).records, [{ key: "playlist:123:Freitag: Café", kind: "string", value }])
  assert.equal(tables.botRecord[0].guildId, "123")
  await writeRecords([{ key: "playlist:123:Freitag: Café", value: null }], db)
  assert.deepEqual(tables.botRecord.map((row) => row.key), ["panel:options:123"])
})

test("nothing personal and nothing unknown is stored", async () => {
  const { tables, db } = world()
  for (const key of ["favorites:123", "panel:greeting:123", "panel:stats:123:m:2026-12", "playlist-share:ABC", "playlist:abc:x", "", null]) {
    await assert.rejects(writeRecords([{ key, kind: "string", value: "1" }], db), CommunityError, String(key))
  }
  await assert.rejects(writeRecords([{ key: "playlist:1:a", kind: "list", value: "1" }], db), CommunityError)
  await assert.rejects(writeRecords([{ key: "playlist:1:a", kind: "string", value: "x".repeat(5_000_001) }], db), CommunityError)
  await assert.rejects(writeRecords(undefined, db), CommunityError)
  await assert.rejects(readRecords(["favorites:1"], db), CommunityError)
  assert.equal(tables.botRecord?.length ?? 0, 0)
})

test("only the bot gets in, and a broken database is an error", async () => {
  const before = { key: process.env.CONTROL_PANEL_API_KEY, read: keys.getApiCredentialsByType, log: console.error }
  process.env.CONTROL_PANEL_API_KEY = "a-key-between-bot-and-website"
  keys.getApiCredentialsByType = async () => []
  console.error = () => undefined
  const ask = (key: string, work: () => Promise<unknown>) => answerBot(new NextRequest("https://vectobeat.test/api/bot/records", { headers: { authorization: `Bearer ${key}` } }), work)
  try {
    assert.equal((await ask("wrong", async () => ({}))).status, 401)
    assert.equal((await ask("a-key-between-bot-and-website", async () => ({ index: [] }))).status, 200)
    assert.equal((await ask("a-key-between-bot-and-website", async () => { throw new Error("away") })).status, 503)
  } finally {
    if (before.key === undefined) delete process.env.CONTROL_PANEL_API_KEY
    else process.env.CONTROL_PANEL_API_KEY = before.key
    keys.getApiCredentialsByType = before.read
    console.error = before.log
  }
})
