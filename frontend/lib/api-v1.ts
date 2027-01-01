import { createHash } from "node:crypto"
import { NextResponse, type NextRequest } from "next/server"
import { bearerTokenFrom, matchesSecret } from "./api-auth"
import { DEFAULT_API_SCOPES, isExpiredToken } from "./api-scopes"
import { callGuildAction } from "./bot-status"
import { getGuildSubscriptionTier, recordApiTokenEvent } from "./db"
import { tierCovers } from "./panel-music"
import { deliverTelemetryWebhook } from "./telemetry-webhooks"
import { logError } from "./utils/error-handling"
import { defaultFindOwner, defaultLimit, TOKEN_FORMAT, type Deps, type Scope, type Caller } from "./api-v1/owners"
import { unauthorized, ApiFailure, BOT_MESSAGES, toTrack, readBody, PLAYER_ACTIONS } from "./api-v1/requests"
import { recorder } from "./api-v1/recording"

/** The public API under /api/v1: one token stands for one server. */
export const createApiV1 = (deps: Deps = {}) => {
  const findOwner = deps.findOwner ?? defaultFindOwner
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const limit = deps.limit ?? defaultLimit
  const call = deps.call ?? callGuildAction
  const deliver = deps.deliver ?? deliverTelemetryWebhook
  const audit = deps.audit ?? recordApiTokenEvent
  const record = recorder(audit)

  const authenticate = async (request: NextRequest, endpoint: string, scope: Scope): Promise<Caller> => {
    const presented = bearerTokenFrom(request.headers.get("authorization"))
    const unknown = () => unauthorized("invalid_token", "Send a valid API token: Authorization: Bearer vb_...")
    if (!TOKEN_FORMAT.test(presented)) throw unknown()

    const hash = createHash("sha256").update(presented).digest("hex")
    const owner = await findOwner(hash)
    if (!owner || !matchesSecret(hash, owner.tokens.map((entry) => entry.hash))) throw unknown()
    const token = owner.tokens.find((entry) => entry.hash === hash)!
    if (token.status === "disabled" || token.leakDetected) throw unauthorized("token_disabled", "This token is switched off.")
    if (isExpiredToken(token)) throw unauthorized("token_expired", "This token has expired.")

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
