/** Requests to other services, with a limit of time. */
import type { songNames } from "./names"
import { settingsEnv } from "../settings"

/** Last.fm, ListenBrainz and Twitch, as far as VectoBeat needs them. Tests hand in their own network and keys. */
export type Net = { env?: Record<string, string | undefined>; fetcher?: typeof fetch }

export type Heard = ReturnType<typeof songNames> & { seconds: number; startedAt: number; uri?: string | null; /** Whether this person has asked for the song. */ own?: boolean }

/** The service no longer accepts the key. Only connecting again helps. */
export class KeyRefused extends Error {}

export class ServiceAway extends Error {}

export const envOf = (net: Net) => net.env ?? settingsEnv()
const TIMEOUT_MS = 10_000

export const send = async (net: Net, url: string, init: RequestInit) => {
  let response: Response
  try {
    response = await (net.fetcher ?? fetch)(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    throw new ServiceAway(error instanceof Error ? error.name : "unknown")
  }
   
  const body: any = await response.json().catch(() => null)
  return { status: response.status, ok: response.ok, body }
}
