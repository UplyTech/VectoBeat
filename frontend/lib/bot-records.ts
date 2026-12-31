import { createHash } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { matchesSecret } from "./api-auth"
import { getApiKeySecrets } from "./api-keys"
import { community, CommunityError, type Db } from "./community/core"
import { logError } from "./utils/error-handling"

/**
 * The second copy of what the bot must not lose: playlists, schedule, rules and options of servers.
 * The bot works in Redis (bot/src/services/storage.py). A shared Redis may throw keys away when its
 * memory runs out, then the bot fetches them here. Nothing personal: favorites and statistics stay in Redis.
 */
const KEPT = /^(playlist|panel:schedule|panel:rules|panel:options|panel:look):(\d{1,20})(?::.{1,400})?$/su
const PAGE = 1000
const AT_ONCE = 100
/** 2000 songs, the most a playlist holds, are about half of this. */
const LONGEST = 5_000_000

const idOf = (key: string) => createHash("sha256").update(key).digest("hex")
const digest = idOf
const guildOf = (key: string) => KEPT.exec(key)?.[2] ?? null

type Change = { key: string; guildId: string; kind: "string" | "hash" | null; value: string | null }
const changeOf = (entry: unknown): Change => {
  const { key, kind, value } = (entry ?? {}) as Record<string, unknown>
  const guildId = typeof key === "string" ? guildOf(key) : null
  if (!guildId) throw new CommunityError("invalid_key")
  if (value === null) return { key: key as string, guildId, kind: null, value: null }
  if ((kind !== "string" && kind !== "hash") || typeof value !== "string" || value.length > LONGEST) throw new CommunityError("invalid_value")
  return { key: key as string, guildId, kind, value }
}

/** Every key with the digest of its content, page by page in the order of the IDs. */
export const listRecords = async (after: string | null, db: Db = community()) => {
  const rows: Db[] = await db.botRecord.findMany({ ...(after ? { where: { id: { gt: after } } } : {}), orderBy: { id: "asc" }, take: PAGE, select: { id: true, key: true, digest: true } })
  return { index: rows.map((row) => [row.key as string, row.digest as string]), next: rows.length === PAGE ? (rows[PAGE - 1].id as string) : null }
}

export const readRecords = async (keys: unknown, db: Db = community()) => {
  if (!Array.isArray(keys) || keys.length > AT_ONCE || !keys.every((key) => typeof key === "string" && guildOf(key))) throw new CommunityError("invalid_key")
  const rows: Db[] = await db.botRecord.findMany({ where: { id: { in: keys.map(idOf) } } })
  return { records: rows.map((row) => ({ key: row.key as string, kind: row.kind as string, value: row.value as string })) }
}

export const writeRecords = async (changes: unknown, db: Db = community(), now = new Date()) => {
  if (!Array.isArray(changes) || changes.length > AT_ONCE) throw new CommunityError("invalid_value")
  const checked = changes.map(changeOf)
  await db.$transaction(async (tx: Db) => {
    for (const { key, guildId, kind, value } of checked) {
      const id = idOf(key)
      if (value === null) {
        await tx.botRecord.deleteMany({ where: { id } })
        continue
      }
      const data = { key, guildId, kind, value, digest: digest(value), updatedAt: now }
      await tx.botRecord.upsert({ where: { id }, update: data, create: { id, ...data } })
    }
  })
  return { written: checked.length }
}

const isBot = async (request: NextRequest) => {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  return Boolean(token) && matchesSecret(token!, await getApiKeySecrets(["control_panel"], { includeEnv: true }))
}

/** A failure never looks like "there is nothing", otherwise the bot would take its data for deleted. */
export const answerBot = async (request: NextRequest, work: () => Promise<unknown>) => {
  if (!(await isBot(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  try {
    return NextResponse.json(await work(), { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    if (error instanceof CommunityError) return NextResponse.json({ error: error.code }, { status: error.status })
    logError("[VectoBeat] Copy of the bot's data failed:", new Error(String((error as { code?: unknown } | null)?.code ?? "unknown")))
    return NextResponse.json({ error: "failed" }, { status: 503 })
  }
}
