import { NextRequest } from "next/server"
import { challengeOf, encodeState, newVerifier, VERIFIER_COOKIE } from "@/lib/login-state"

/**
 * Replaces global fetch with a stand-in for the three Discord endpoints the
 * OAuth callback calls. Every other URL throws, so no test reaches the
 * network.
 */
export type DiscordStubUser = { id: string; username: string; email?: string | null; verified?: boolean; phone?: string | null }

export const installDiscordStub = (user: DiscordStubUser, accessToken: string) => {
  const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url
    if (url === "https://discord.com/api/oauth2/token") return json({ access_token: accessToken, token_type: "Bearer" })
    if (url === "https://discord.com/api/users/@me") {
      return json({ avatar: null, discriminator: "0", global_name: user.username, ...user })
    }
    if (url === "https://discord.com/api/users/@me/guilds") return json([])
    throw new Error(`network access is disabled in this test (${url})`)
  }) as typeof fetch
}

/** The way back from Discord in the browser that began the login: matching state and cookie. */
export const returnFromDiscord = (wanted?: string, extra: Record<string, string> = {}, origin = "https://vectobeat.example") => {
  const verifier = newVerifier()
  const url = new URL("/api/auth/discord/callback", origin)
  url.search = new URLSearchParams({ code: "abc", state: encodeState({ n: challengeOf(verifier), r: `${origin}/api/auth/discord/callback`, ...(wanted && { u: wanted }) }), ...extra }).toString()
  return new NextRequest(new Request(url, { headers: { cookie: `${VERIFIER_COOKIE}=${verifier}` } }))
}
