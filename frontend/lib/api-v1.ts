import { createHash } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { bearerTokenFrom, matchesSecret } from "./api-auth"
import { DEFAULT_API_SCOPES } from "./api-scopes"
import { callGuildAction } from "./bot-status"
import { getGuildSubscriptionTier, getPool, getServerSettings, recordApiTokenEvent } from "./db"
import { tierCovers } from "./panel-music"
import { resolveClientIp, resolveClientLocation } from "./request-metadata"
import type { ServerApiToken } from "./server-settings"
import { deliverTelemetryWebhook } from "./telemetry-webhooks"
import { logError } from "./utils/error-handling"

type Scope = "queue.read" | "queue.write" | "integrations.manage"
type Owner = { guildId: string; tokens: ServerApiToken[] }
type Caller = { guildId: string; actor: { actorId?: string } }

type Deps = {
  findOwner?: (_hash: string) => Promise<Owner | null>
  fetchTier?: typeof getGuildSubscriptionTier
  /** Counts one request and returns the seconds to wait, 0 when there is room. */
  limit?: (_tokenId: string) => Promise<number>
  call?: typeof callGuildAction
  deliver?: typeof deliverTelemetryWebhook
  audit?: typeof recordApiTokenEvent
}

const TOKEN_FORMAT = /^vb_[0-9a-f]{48}$/
const PLAYER_ACTIONS = new Set(["pause", "resume", "skip", "volume"])
const BODY_LIMIT = 10_000
const AUDIT_PAUSE_MS = 10 * 60_000

class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message)
  }
}

const unauthorized = (code: string, message: string) => new ApiFailure(401, code, message, { "WWW-Authenticate": "Bearer" })

/** What the bot answers when it cannot do something. The status code comes from the bot. */
const BOT_MESSAGES: Record<string, string> = {
  not_connected: "The bot is not in a voice channel.",
  nothing_playing: "Nothing is playing right now.",
  nothing_found: "No song matches this query.",
  queue_changed: "There is no such song at this position any more. Read the queue again.",
  queue_full: "The queue is full.",
  source_not_in_plan: "This music source is switched off or not part of the plan of this server.",
  no_voice_channel: "Nobody is in a voice channel, so the bot does not know where to play.",
  missing_permission: "The bot may not join or speak in this voice channel.",
  bot_not_on_server: "The bot is not on this server.",
  storage_unavailable: "The bot cannot reach its storage right now. Try again later.",
  bot_unreachable: "The bot does not answer right now. Try again later.",
}

const defaultFindOwner = async (hash: string): Promise<Owner | null> => {
  const db = getPool()
  if (!db) throw new Error("No database configured")
  const rows = await db.$queryRaw<Array<{ guildId: string }>>`
    SELECT guild_id AS guildId FROM server_settings
    WHERE JSON_CONTAINS(settings, JSON_OBJECT('hash', CONVERT(${hash} USING utf8mb4)), '$.apiTokens') LIMIT 1`
  if (!rows.length) return null
  const { guildId } = rows[0]
  return { guildId, tokens: (await getServerSettings(guildId)).apiTokens }
}

const defaultLimit = async (tokenId: string) => {
  // Loaded late, because the module connects to Redis at once.
  const { apiRateLimiter } = await import("./rate-limit")
  try {
    await apiRateLimiter.consume(`v1:${tokenId}`)
    return 0
  } catch (rejected) {
    if (rejected instanceof Error) throw rejected
    return Math.max(1, Math.ceil((rejected as { msBeforeNext: number }).msBeforeNext / 1000))
  }
}

const isExpired = (token: ServerApiToken) => Boolean(token.expiresAt) && !(Date.parse(token.expiresAt!) > Date.now())

const readBody = async (request: NextRequest): Promise<Record<string, unknown>> => {
  if (Number(request.headers.get("content-length") ?? 0) > BODY_LIMIT) throw new ApiFailure(413, "body_too_large", "The body is too large.")
  const raw = await request.text()
  if (raw.length > BODY_LIMIT) throw new ApiFailure(413, "body_too_large", "The body is too large.")
  try {
    const body = JSON.parse(raw)
    if (body && typeof body === "object" && !Array.isArray(body)) return body
  } catch {
    // answered below
  }
  throw new ApiFailure(400, "invalid_json", "The body has to be a JSON object.")
}

const toTrack = (track: any) =>
  track ? { title: track.title, author: track.author, duration: track.duration, uri: track.uri ?? null, requester: track.requester ?? null } : null

/** The public API under /api/v1: one token stands for one server. */
export const createApiV1 = (deps: Deps = {}) => {
  const findOwner = deps.findOwner ?? defaultFindOwner
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const limit = deps.limit ?? defaultLimit
  const call = deps.call ?? callGuildAction
  const deliver = deps.deliver ?? deliverTelemetryWebhook
  const audit = deps.audit ?? recordApiTokenEvent
  const lastAudit = new Map<string, number>()

  /** Programs may ask every few seconds: reads are recorded once per ten minutes, changes always. */
  const record = async (request: NextRequest, guildId: string, token: ServerApiToken, endpoint: string, scope: Scope) => {
    if (scope === "queue.read") {
      const key = `${token.id} ${endpoint}`
      const now = Date.now()
      if (now - (lastAudit.get(key) ?? 0) < AUDIT_PAUSE_MS) return
      if (lastAudit.size > 5_000) lastAudit.clear()
      lastAudit.set(key, now)
    }
    await audit({
      guildId,
      tokenId: token.id,
      action: "used",
      actorId: null,
      actorName: "api",
      metadata: {
        endpoint,
        scopes: [scope],
        tokenLabel: token.label,
        ipAddress: resolveClientIp(request),
        location: resolveClientLocation(request),
        userAgent: request.headers.get("user-agent") || null,
      },
    })
  }

  const authenticate = async (request: NextRequest, endpoint: string, scope: Scope): Promise<Caller> => {
    const presented = bearerTokenFrom(request.headers.get("authorization"))
    const unknown = () => unauthorized("invalid_token", "Send a valid API token: Authorization: Bearer vb_...")
    if (!TOKEN_FORMAT.test(presented)) throw unknown()

    const hash = createHash("sha256").update(presented).digest("hex")
    const owner = await findOwner(hash)
    if (!owner || !matchesSecret(hash, owner.tokens.map((entry) => entry.hash))) throw unknown()
    const token = owner.tokens.find((entry) => entry.hash === hash)!
    if (token.status === "disabled" || token.leakDetected) throw unauthorized("token_disabled", "This token is switched off.")
    if (isExpired(token)) throw unauthorized("token_expired", "This token has expired.")

    const wait = await limit(token.id)
    if (wait > 0) throw new ApiFailure(429, "rate_limited", `Too many requests. Try again in ${wait} seconds.`, { "Retry-After": String(wait) })

    if (!tierCovers(await fetchTier(owner.guildId), "pro")) throw new ApiFailure(403, "plan_required", "The API needs the Pro plan or higher for this server.")
    const scopes = Array.isArray(token.scopes) && token.scopes.length ? token.scopes : DEFAULT_API_SCOPES
    if (!scopes.includes(scope)) throw new ApiFailure(403, "missing_scope", `This token does not have the scope ${scope}.`)

    await record(request, owner.guildId, token, endpoint, scope)
    // Songs and the DJ log need a person: the one who created the token.
    const actor = /^\d{1,20}$/.test(token.createdBy ?? "") ? { actorId: token.createdBy! } : {}
    return { guildId: owner.guildId, actor }
  }

  const ask = async ({ guildId, actor }: Caller, action: string, data: Record<string, unknown> = {}): Promise<any> => {
    const answer = await call(guildId, action, { ...data, ...actor })
    if (answer.status >= 200 && answer.status < 300) return answer.body.result
    const code = String(answer.body.error ?? "")
    if (Object.hasOwn(BOT_MESSAGES, code)) throw new ApiFailure(answer.status, code, BOT_MESSAGES[code])
    throw new ApiFailure(502, "bot_error", "The bot could not do this.")
  }

  const route =
    <P>(endpoint: string, scope: Scope, run: (_caller: Caller, _request: NextRequest, _params: P) => Promise<{ status?: number; body: unknown }>) =>
    async (request: NextRequest, context: { params: Promise<P> }): Promise<Response> => {
      const headers = { "Cache-Control": "no-store" }
      try {
        const caller = await authenticate(request, endpoint, scope)
        const { status = 200, body } = await run(caller, request, await context.params)
        return NextResponse.json(body, { status, headers })
      } catch (error) {
        const failure = error instanceof ApiFailure ? error : new ApiFailure(503, "temporarily_unavailable", "This does not work right now. Try again later.")
        if (failure !== error) logError(`${endpoint} failed`, error)
        return NextResponse.json({ error: { code: failure.code, message: failure.message } }, { status: failure.status, headers: { ...headers, ...failure.headers } })
      }
    }

  return {
    queue: route("GET /api/v1/queue", "queue.read", async (caller) => {
      const state = await ask(caller, "state")
      return {
        body: {
          guildId: caller.guildId,
          connected: state.connected,
          paused: state.paused,
          volume: state.volume,
          elapsed: state.position,
          nowPlaying: toTrack(state.nowPlaying),
          queue: state.queue.map((track: unknown, index: number) => ({ position: index + 1, ...toTrack(track) })),
          queueLength: state.queueLength,
        },
      }
    }),

    addTrack: route("POST /api/v1/queue/tracks", "queue.write", async (caller, request) => {
      const { query } = await readBody(request)
      const wanted = typeof query === "string" ? query.trim() : ""
      if (!wanted || wanted.length > 500) throw new ApiFailure(400, "invalid_query", "query has to be a text of 1 to 500 characters: a song name or a link.")
      const { added, title } = await ask(caller, "play", { query: wanted })
      return { status: 201, body: { added, title } }
    }),

    removeTrack: route<{ position: string }>("DELETE /api/v1/queue/tracks/{position}", "queue.write", async (caller, request, { position }) => {
      if (!/^[1-9]\d{0,5}$/.test(position)) throw new ApiFailure(400, "invalid_position", "The position is a whole number. 1 is the next song.")
      const title = request.nextUrl.searchParams.get("title")
      await ask(caller, "remove", { index: Number(position) - 1, ...(title ? { title } : {}) })
      return { body: { removed: Number(position) } }
    }),

    player: route<{ action: string }>("POST /api/v1/player/{action}", "queue.write", async (caller, request, { action }) => {
      if (!PLAYER_ACTIONS.has(action)) throw new ApiFailure(404, "unknown_action", "Possible actions: pause, resume, skip, volume.")
      if (action !== "volume") {
        await ask(caller, action)
        return { body: { ok: true } }
      }
      const { volume } = await readBody(request)
      if (!Number.isInteger(volume) || (volume as number) < 0 || (volume as number) > 200) throw new ApiFailure(400, "invalid_volume", "volume has to be a whole number from 0 to 200.")
      await ask(caller, "volume", { value: volume })
      return { body: { ok: true } }
    }),

    history: route("GET /api/v1/history", "queue.read", async (caller) => {
      const tracks: any[] = await ask(caller, "history")
      return { body: { guildId: caller.guildId, tracks: tracks.map((track) => ({ ...toTrack(track), playedAt: track.playedAt })) } }
    }),

    testWebhook: route("POST /api/v1/webhooks/test", "integrations.manage", async ({ guildId }) => {
      const result = await deliver({ guildId, event: "test", payload: { message: "Your webhook works." }, source: "api" })
      if (result.delivered) return { body: { delivered: true, status: result.status } }
      if (result.reason === "webhooks_disabled") throw new ApiFailure(409, "webhooks_disabled", "Sending events is switched off for this server.")
      if (result.reason === "missing_endpoint") throw new ApiFailure(409, "missing_endpoint", "No webhook address is saved for this server.")
      throw new ApiFailure(502, "webhook_failed", result.status ? `Your address answered with status ${result.status}.` : "Your address could not be reached.")
    }),
  }
}

export const apiV1 = createApiV1()
