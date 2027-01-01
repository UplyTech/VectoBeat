/** Reads requests to the public API and its errors. */
import type { NextRequest } from "next/server"

export const PLAYER_ACTIONS = new Set(["pause", "resume", "skip", "volume"])
const BODY_LIMIT = 10_000

export class ApiFailure extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message)
  }
}

export const unauthorized = (code: string, message: string) => new ApiFailure(401, code, message, { "WWW-Authenticate": "Bearer" })

/** What the bot answers when it cannot do something. The status code comes from the bot. */
export const BOT_MESSAGES: Record<string, string> = {
  not_connected: "The bot is not in a voice channel.",
  nothing_playing: "Nothing is playing right now.",
  nothing_found: "No song matches this query.",
  queue_changed: "There is no such song at this position any more. Read the queue again.",
  queue_full: "The queue is full.",
  source_not_in_plan: "This music source is switched off or not part of the plan of this server.",
  no_voice_channel: "Nobody is in a voice channel, so the bot does not know where to play.",
  missing_permission: "The bot may not join or speak in this voice channel.",
  bot_not_on_server: "The bot is not on this server.",
  local_mode: "This copy of VectoBeat has no licence and only plays on one server.",
  storage_unavailable: "The bot cannot reach its storage right now. Try again later.",
  bot_unreachable: "The bot does not answer right now. Try again later.",
}

export const readBody = async (request: NextRequest): Promise<Record<string, unknown>> => {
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

export const toTrack = (track: any) =>
  track ? { title: track.title, author: track.author, duration: track.duration, uri: track.uri ?? null, requester: track.requester ?? null } : null
