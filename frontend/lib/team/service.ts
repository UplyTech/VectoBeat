import { logError } from "@/lib/utils/error-handling"
import { TeamError } from "./errors"
import type { Db } from "./tickets"

export type Env = Record<string, string | undefined>
/** Tests hand in their own environment, network and database. */
export type ServiceDeps = { env?: Env; fetcher?: typeof fetch; db?: Db }
/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers of other services, read field by field */
export type Answer = any

/**
 * One request to a service we rent. What goes wrong becomes a code for
 * components/team/parts.tsx; the answer of the service and the access key
 * reach neither the browser nor the log.
 */
export const askService = async (name: string, url: URL, init: { method?: string; headers: Record<string, string>; body?: unknown }, fetcher: typeof fetch = fetch): Promise<{ data: Answer; headers: Headers }> => {
  let response: Response
  try {
    response = await fetcher(url, {
      method: init.method ?? "GET",
      headers: { ...init.headers, ...(init.body === undefined ? {} : { "Content-Type": "application/json" }) },
      ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    })
  } catch (error) {
    logError(`[VectoBeat] ${name} did not answer:`, new Error(error instanceof Error ? error.name : "unknown"))
    throw new TeamError(502, "service_away")
  }
  if (response.ok) return { data: response.status === 204 ? null : await response.json().catch(() => null), headers: response.headers }
  logError(`[VectoBeat] ${name} answered with an error:`, new Error(`${init.method ?? "GET"} ${url.pathname}: ${response.status}`))
  // GitHub says 403 when too many questions were asked, which has nothing to do with the key.
  const tooMany = response.status === 429 || (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0")
  if (tooMany) throw new TeamError(502, "service_away")
  if (response.status === 401 || response.status === 403) throw new TeamError(502, "service_refused")
  if (response.status === 404 || response.status === 410) throw new TeamError(404, "not_found")
  if (response.status === 405 || response.status === 409) throw new TeamError(409, "changed_meanwhile")
  if (response.status === 400 || response.status === 422) throw new TeamError(400, "not_accepted")
  throw new TeamError(502, "service_away")
}
