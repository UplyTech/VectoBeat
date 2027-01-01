/** What the tests "connections" share. */


/** Last.fm, ListenBrainz, Twitch and the overlay. In-memory database, no network. */
process.env.DATA_ENCRYPTION_KEY = "a-key-for-the-tests"

export const ME = "111111111111111111"
export const OTHER = "222222222222222222"
export const GUILD = "900000000000000001"
export const env = { LASTFM_API_KEY: "key", LASTFM_API_SECRET: "secret", TWITCH_CLIENT_ID: "client", TWITCH_CLIENT_SECRET: "hidden" }
export const dates = { userConnection: { createdAt: new Date(0) }, serverConnection: { createdAt: new Date(0) } }
type Call = { url: string; body: string; headers: Record<string, string> }

/** Answers by the end of the address and remembers what was asked. */
export const network = (answers: Record<string, Array<[number, unknown]>>) => {
  const calls: Call[] = []
  const fetcher = (async (url: string, init: RequestInit = {}) => {
    calls.push({ url: String(url), body: String(init.body ?? ""), headers: (init.headers ?? {}) as Record<string, string> })
    const list = answers[Object.keys(answers).find((end) => String(url).endsWith(end)) ?? ""]
    const [status, body] = (list?.length ?? 0) > 1 ? list!.shift()! : (list?.[0] ?? [500, null])
    return new Response(JSON.stringify(body), { status })
  }) as unknown as typeof fetch
  return { calls, fetcher }
}

export const load = async () => ({ ...(await import("../../lib/connections/store")), ...(await import("../../lib/connections/from-bot")), ...(await import("../../lib/connections/services")), ...(await import("../../lib/connections/names")) })
export const heardSong = { kind: "heard", title: "Halden - Second Sunrise", author: "Halden", source: "youtube", duration: 224_000, startedAt: 1_767_000_000, requester: ME, listeners: [ME, OTHER, "333333333333333333"] }
export const twitchKeys = { access: "a1", refresh: "r1", userId: "77", checkedAt: Date.now(), on: true }
export const nowPlaying = { kind: "playing", guildId: GUILD, title: "Second Sunrise", author: "Halden", source: "spotify" }
