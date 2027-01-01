/** Small helpers for trying a setting out. */
import type { Env } from "./index"
import { reachable } from "./addresses"
import { deliverMail } from "../mailer"
import { connectTo } from "../team/mailbox"

/**
 * The test buttons. Each one tries the values with the draft on top, so a mistake shows before it counts.
 * The answer is only a word: what a service says and what was sent to it stay here, also out of the log.
 */
export type Result = "ok" | "missing" | "refused" | "away" | "not_found" | "wrong" | "no_address"

export type Probe = { what: ProbeName; result: Result; /** Which one of several, e.g. the name of a music server. */ which?: string }
export type ProbeName = "smtp" | "imap" | "stripe" | "stripe_price" | "bot_token" | "extra_bots" | "guild" | "channel" | "lavalink" | "alert_channel" | "alert_mail" | "twitch" | "lastfm" | "sentry" | "github_team" | "github_changelog" | "uplytech" | "uplytech_plans"

export type ProbeDeps = { env: Env; fetcher?: typeof fetch; ownEmail: string | null; language: "de" | "en"; mail?: typeof deliverMail; imap?: typeof connectTo; mayReach?: typeof reachable }

const TIMEOUT_MS = 8000

const verdict = (status: number): Result => (status >= 200 && status < 300 ? "ok" : status === 401 || status === 403 ? "refused" : status === 404 ? "not_found" : status >= 500 || status === 429 ? "away" : "wrong")

export const ask = async (deps: ProbeDeps, address: string, init: RequestInit = {}): Promise<Result> => {
  try {
    const response = await (deps.fetcher ?? fetch)(address, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) })
    await response.body?.cancel().catch(() => undefined)
    return verdict(response.status)
  } catch {
    return "away"
  }
}

export const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}`, "User-Agent": "VectoBeat-Team" } })
export const hostOf = (address: string) => new URL(address).hostname.replace(/^\[|\]$/g, "")
export const may = (deps: ProbeDeps, host: string, ownNetwork: boolean) => (deps.mayReach ?? reachable)(host, ownNetwork)
