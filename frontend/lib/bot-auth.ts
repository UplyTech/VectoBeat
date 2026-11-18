import { getApiKeySecrets } from "./api-keys"

/**
 * Auth for calls from the frontend to the bot's status API.
 *
 * The bot accepts exactly one key, STATUS_API_KEY, and only as
 * `Authorization: Bearer <key>` (bot/src/services/status_api_service.py,
 * `_authorized`). The frontend therefore sends the `status_api` key: the
 * active one from the API key store first, then STATUS_API_KEY /
 * BOT_STATUS_API_KEY from the env. Other service keys (control panel,
 * server settings, push secrets) are not sent to the bot, and the key never
 * goes into the URL, where it would end up in access logs.
 */
export const statusApiTokens = () => getApiKeySecrets(["status_api"], { includeEnv: true })

export const statusApiHeaders = (token: string | null | undefined): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {}

const isUnauthorized = (error: unknown) => {
  const status = (error as { status?: unknown } | null)?.status
  return status === 401 || status === 403
}

/**
 * Runs `request` with the status_api key. When the bot answers 401/403 the
 * next candidate is tried (a key rotated in the store but not yet in the
 * bot's env); other errors are thrown at once.
 */
export const withStatusApiAuth = async <T>(request: (headers: Record<string, string>) => Promise<T>): Promise<T> => {
  const tokens = await statusApiTokens()
  if (!tokens.length) return request({})
  let lastError: unknown = null
  for (const token of tokens) {
    try {
      return await request(statusApiHeaders(token))
    } catch (error) {
      if (!isUnauthorized(error)) throw error
      lastError = error
    }
  }
  throw lastError
}
