/** What the tests "api-v1" share. */
import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import { NextRequest } from "next/server"
import { createApiV1 } from "@/lib/api-v1"

export const TOKEN = `vb_${"a1".repeat(24)}`
export const GUILD = "900000000000000001"
export const CREATOR = "800000000000000001"
const hash = (value: string) => createHash("sha256").update(value).digest("hex")
export const none = { params: Promise.resolve({}) }

export const record = (extra: Record<string, unknown> = {}) => ({
  id: "token-1",
  label: "Stream deck",
  hash: hash(TOKEN),
  lastFour: "a1a1",
  createdAt: "2026-01-01T00:00:00.000Z",
  scopes: ["queue.read", "queue.write", "integrations.manage"],
  createdBy: CREATOR,
  status: "active" as const,
  ...extra,
})

const STATE = {
  connected: true,
  channelId: "11",
  channels: [{ id: "11", name: "Secret meeting", listeners: 2 }],
  paused: false,
  volume: 70,
  loop: "off",
  position: 1200,
  nowPlaying: { title: "One", author: "A", duration: 1000, uri: null, requester: "7" },
  queue: [{ title: "Two", author: "B", duration: 2000, uri: null, requester: "7" }],
  queueLength: 1,
}

export type Options = {
  token?: Record<string, unknown>
  tier?: string
  wait?: number
  bot?: { status: number; body: Record<string, unknown> }
  webhook?: { delivered: boolean; status?: number; reason?: string }
  broken?: boolean
}

export const setup = (options: Options = {}) => {
  const calls: unknown[][] = []
  const audit: any[] = []
  const asked: string[] = []
  const api = createApiV1({
    findOwner: async (hashed) => {
      asked.push(hashed)
      if (options.broken) throw new Error("database is down")
      return hashed === hash(TOKEN) ? { guildId: GUILD, tokens: [record({ id: "other", hash: hash("x") }), record(options.token)] } : null
    },
    fetchTier: (async () => options.tier ?? "pro") as any,
    limit: async () => options.wait ?? 0,
    call: async (...args) => {
      calls.push(args)
      return options.bot ?? { status: 200, body: { ok: true, result: args[1] === "state" ? STATE : args[1] === "history" ? [{ title: "Old", playedAt: "t" }] : args[1] === "play" ? { added: 1, title: "Found" } : null } }
    },
    deliver: async (params) => {
      calls.push(["webhook", params.guildId, params.event])
      return options.webhook ?? { delivered: true, status: 204 }
    },
    audit: async (event) => {
      audit.push(event)
    },
  })
  return { api, calls, audit, asked }
}

export const request = (method = "GET", body?: unknown, authorization: string | null = `Bearer ${TOKEN}`, url = "https://vectobeat.example/api/v1/x") =>
  new NextRequest(url, {
    method,
    headers: authorization ? { authorization } : {},
    ...(body === undefined ? {} : { body: typeof body === "string" ? body : JSON.stringify(body) }),
  })

export const read = async (response: Response) => ({ status: response.status, body: await response.json() })

export const code = async (response: Response) => {
  const { status, body } = await read(response)
  assert.equal(typeof body.error.message, "string")
  return [status, body.error.code]
}
