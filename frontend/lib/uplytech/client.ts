import { logError } from "../utils/error-handling"
import { uplytech, type UplytechConfig } from "./config"
import { note, sharedStore, type Store } from "./store"

/** Requests to the UplyTech API: short, at most one repetition, and none at all while it is down. */
export type Trouble = "off" | "away" | "paused" | "refused" | "not_found" | "too_many" | "not_accepted"
export class UplytechError extends Error {
  constructor(readonly code: Trouble) {
    super(code)
    this.name = "UplytechError"
  }
}

const FAILURES = 5
const WITHIN_MS = 30_000
const PAUSE_MS = 30_000
export const TIMEOUT_MS = 3000

/** Five failures within 30 seconds stop all requests for 30 seconds, then a single one may try. */
export const createBreaker = (now: () => number = Date.now) => {
  let failures: number[] = []
  let pausedUntil = 0
  let trying = false
  return {
    paused: () => now() < pausedUntil || trying,
    enter: () => {
      if (now() < pausedUntil || trying) return false
      if (pausedUntil) trying = true
      return true
    },
    worked: () => {
      failures = []
      pausedUntil = 0
      trying = false
    },
    failed: () => {
      const at = now()
      failures = [...failures.filter((time) => at - time < WITHIN_MS), at]
      if (trying || failures.length >= FAILURES) pausedUntil = at + PAUSE_MS
      trying = false
    },
  }
}
export type Breaker = ReturnType<typeof createBreaker>
export const breaker = createBreaker()

export type Ask = {
  /** Stands in the log instead of the address, which may hold an ID. */
  name: string
  path: string
  body?: unknown
  /** Only looks something up, so it may be asked once more. */
  reads?: boolean
  open?: boolean
  headers?: Record<string, string>
}
export type ClientDeps = { config?: UplytechConfig | null; fetcher?: typeof fetch; store?: Store; breaker?: Breaker; wait?: (_ms: number) => Promise<void>; timeoutMs?: number }

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))
const codeOf = (status: number): Trouble =>
  status === 401 || status === 403 ? "refused" : status === 404 || status === 410 ? "not_found" : status === 429 ? "too_many" : status >= 500 || status === 408 || status < 400 ? "away" : "not_accepted"

let lastLog = { text: "", at: 0 }
const log = (text: string) => {
  if (lastLog.text === text && Date.now() - lastLog.at < 60_000) return
  lastLog = { text, at: Date.now() }
  logError("[VectoBeat] UplyTech API:", new Error(text))
}

export const askUplytech = async (ask: Ask, deps: ClientDeps = {}): Promise<any> => {
  const config = deps.config === undefined ? uplytech() : deps.config
  if (!config || (!ask.open && !config.apiKey)) throw new UplytechError("off")
  const { fetcher = fetch, store = sharedStore, wait = pause, timeoutMs = TIMEOUT_MS } = deps
  const gate = deps.breaker ?? breaker
  if (!gate.enter()) throw new UplytechError("paused")

  const once = async () => {
    let response: Response
    try {
      response = await fetcher(`${config.apiUrl}${ask.path}`, {
        method: ask.body === undefined ? "GET" : "POST",
        headers: { Accept: "application/json", ...ask.headers, ...(ask.open ? {} : { "X-API-Key": config.apiKey! }), ...(ask.body === undefined ? {} : { "Content-Type": "application/json" }) },
        ...(ask.body === undefined ? {} : { body: JSON.stringify(ask.body) }),
        cache: "no-store",
        // A redirect would carry the key to another address.
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      })
      if (response.ok) return response.status === 204 ? null : await response.json()
    } catch {
      throw new UplytechError("away")
    }
    throw new UplytechError(codeOf(response.status))
  }

  try {
    const answer = await once().catch(async (error: UplytechError) => {
      if (!ask.reads || error.code !== "away") throw error
      await wait(200)
      return once()
    })
    gate.worked()
    void note("ok", ask.name, store)
    return answer
  } catch (error) {
    const { code } = error as UplytechError
    // An answer that says no is still an answer.
    if (code === "away" || code === "too_many") gate.failed()
    else gate.worked()
    if (code !== "not_found") {
      void note("trouble", code, store)
      log(`${ask.name}: ${code}`)
    }
    throw error
  }
}
