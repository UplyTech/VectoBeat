import { NextResponse, type NextRequest } from "next/server"
import { bearerTokenFrom, matchesSecret, normalizeToken } from "../api-auth"
import { resolveRateLimitIp } from "../client-ip"
import { teamDb, type Db } from "../team/tickets"
import { logError } from "../utils/error-handling"
import { BOT_KEYS } from "./catalog"
import { snapshot } from "./index"
import { botHas, loadValues, type Loaded } from "./store"

/**
 * The bot fetches its values here, and only those it reads. Only CONTROL_PANEL_API_KEY from the .env opens
 * this. Keys from the page "Keys" do not: whoever can make one there could read passwords with it.
 */
const SHORTEST_KEY = 16
/** Stands in bot/config.yml, so everybody knows it. */
const PUBLIC_KEYS = ["dev_control_panel_api_key"]
type Limit = (_key: string) => Promise<boolean>
const withinLimit: Limit = async (key) => (await import("../rate-limit")).apiRateLimiter.consume(key, 5).then(() => true, () => false)
type Deps = { db?: Db; limit?: Limit; load?: (_db?: Db) => Promise<Loaded | null> }

const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } })

export const settingsForBot = async (request: NextRequest, { db, limit = withinLimit, load = loadValues }: Deps = {}) => {
  const key = normalizeToken(process.env.CONTROL_PANEL_API_KEY)
  if (key.length < SHORTEST_KEY || PUBLIC_KEYS.includes(key)) {
    logError(`[VectoBeat] The bot gets no settings: CONTROL_PANEL_API_KEY needs at least ${SHORTEST_KEY} characters of its own.`, null)
    return answer({ error: "key_too_weak" }, 403)
  }
  if (!matchesSecret(bearerTokenFrom(request.headers.get("authorization")), [key])) {
    if (!(await limit(`settings-bot:${resolveRateLimitIp(request.headers)}`))) return answer({ error: "too_many_requests" }, 429)
    return answer({ error: "unauthorized" }, 401)
  }
  const { mode } = snapshot()
  // Nothing was taken over yet, for example without DATA_ENCRYPTION_KEY: the bot keeps to its own .env.
  if (mode === "env") return answer({ managed: false })
  try {
    const loaded = mode === "ready" ? await load(db).catch(() => snapshot()) : await load(db)
    if (!loaded) return answer({ error: "not_ready" }, 503)
    const { version, values, unreadable } = loaded
    if (request.nextUrl.searchParams.get("version") === String(version)) return answer({ managed: true, version, changed: false })
    await botHas(version, request.nextUrl.searchParams.get("start") === "1", db ?? teamDb()).catch(() => undefined)
    return answer({ managed: true, version, changed: true, keys: BOT_KEYS, unreadable: BOT_KEYS.filter((name) => unreadable.includes(name)), values: Object.fromEntries(BOT_KEYS.filter((name) => values[name]).map((name) => [name, values[name]])) })
  } catch (error) {
    logError("[VectoBeat] Settings for the bot not loaded:", new Error(String((error as { code?: unknown } | null)?.code ?? "unknown")))
    return answer({ error: "not_ready" }, 503)
  }
}
