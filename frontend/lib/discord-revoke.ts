/**
 * Revokes a Discord OAuth access token (security review S8), used when an
 * account is deleted. Best effort: a failure is logged by the caller's
 * context but never blocks the deletion, which already happened. The
 * session token of this panel is the Discord access token itself.
 */
import { DISCORD_CLIENT_ID } from "./config"

export const DISCORD_REVOKE_URL = "https://discord.com/api/oauth2/token/revoke"

type RevokeFetch = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal?: AbortSignal },
) => Promise<{ ok: boolean }>

export const revokeDiscordToken = async (
  token: string | null | undefined,
  fetchImpl: RevokeFetch = fetch as unknown as RevokeFetch,
  credentials: { clientId?: string; clientSecret?: string } = {},
): Promise<boolean> => {
  const clientId = credentials.clientId ?? DISCORD_CLIENT_ID
  const clientSecret = credentials.clientSecret ?? process.env.DISCORD_CLIENT_SECRET ?? ""
  if (!token || !clientId || !clientSecret) return false
  try {
    const res = await fetchImpl(DISCORD_REVOKE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        token,
        token_type_hint: "access_token",
      }).toString(),
      signal: AbortSignal.timeout(5000),
    })
    return res.ok
  } catch {
    return false
  }
}
