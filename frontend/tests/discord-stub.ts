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
