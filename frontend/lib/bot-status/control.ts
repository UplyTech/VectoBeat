/** Sends wishes to the bot. */
import { withStatusApiAuth } from "../bot-auth"
import { apiClient } from "../api-client"
import { logError } from "../utils/error-handling"
import { buildControlCandidates, deriveControlEndpoint, preferred, endpointCooldowns, ENDPOINT_COOLDOWN_MS } from "./addresses"

const postToBotControl = async (path: string, body: Record<string, any>): Promise<boolean> => {
  const nowMs = Date.now()
  const candidates = buildControlCandidates()
  let lastError: unknown = null
  for (const endpoint of candidates) {
    const target = deriveControlEndpoint(endpoint, path)
    if (!target) {
      continue
    }
    try {
      await withStatusApiAuth((authHeaders) =>
        apiClient<any>(target, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders,
          },
          signal: AbortSignal.timeout(5000),
          body: JSON.stringify(body),
        }),
      )
      preferred.endpoint = endpoint
      // The endpoint answered: it is reachable for status reads again.
      endpointCooldowns.delete(endpoint)
      return true
    } catch (error) {
      lastError = error
      endpointCooldowns.set(endpoint, nowMs + ENDPOINT_COOLDOWN_MS)
      continue
    }
  }
  if (lastError) {
    logError("Bot control request failed", lastError)
  }
  return false
}

export const triggerRoutingRebalance = async (guildId: string): Promise<boolean> =>
  postToBotControl("/reconcile-routing", { guildId })

export const notifySettingsChange = async (guildId: string): Promise<boolean> =>
  postToBotControl("/reconcile-settings", { guildId })

export const sendBotControlAction = async (action: string, payload: Record<string, any> = {}) =>
  postToBotControl(`/control/${action}`, { action, ...payload })

/** One music action for one server. Passes the answer of the bot on, including its error code. */
export const callGuildAction = async (
  guildId: string,
  action: string,
  data: Record<string, unknown>,
): Promise<{ status: number; body: Record<string, unknown> }> => {
  for (const endpoint of buildControlCandidates()) {
    const target = deriveControlEndpoint(endpoint, `/guild/${guildId}/${action}`)
    if (!target) continue
    try {
      const response = await withStatusApiAuth(async (headers) => {
        const answer = await fetch(target, {
          method: "POST",
          headers: { "Content-Type": "application/json", ...headers },
          signal: AbortSignal.timeout(12_000),
          body: JSON.stringify(data),
        })
        // Lets withStatusApiAuth try the next key.
        if (answer.status === 401) throw Object.assign(new Error("The bot refused the status API key"), { status: 401 })
        return answer
      })
      const body = (await response.json().catch(() => null)) as Record<string, unknown> | null
      // Without JSON something else answered on that port.
      if (body) return { status: response.status, body }
    } catch (error) {
      logError("Guild action could not reach the bot", error)
    }
  }
  return { status: 503, body: { error: "bot_unreachable" } }
}
