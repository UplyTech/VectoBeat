import { createHash } from "node:crypto"
import type { songNames } from "./names"

/** Last.fm, ListenBrainz and Twitch, as far as VectoBeat needs them. Tests hand in their own network and keys. */
export type Net = { env?: Record<string, string | undefined>; fetcher?: typeof fetch }
export type Heard = ReturnType<typeof songNames> & { seconds: number; startedAt: number; uri?: string | null; /** Whether this person has asked for the song. */ own?: boolean }

/** The service no longer accepts the key. Only connecting again helps. */
export class KeyRefused extends Error {}
export class ServiceAway extends Error {}

const envOf = (net: Net) => net.env ?? process.env
const TIMEOUT_MS = 10_000

const send = async (net: Net, url: string, init: RequestInit) => {
  let response: Response
  try {
    response = await (net.fetcher ?? fetch)(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) })
  } catch (error) {
    throw new ServiceAway(error instanceof Error ? error.name : "unknown")
  }
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers of other services, read field by field */
  const body: any = await response.json().catch(() => null)
  return { status: response.status, ok: response.ok, body }
}

// ---------------------------------------------------------------- Last.fm
const LASTFM = "https://ws.audioscrobbler.com/2.0/"
/** 4 and 9: the person has taken the permission back. 14 and 15: the token of the sign-in is no longer good. */
const LASTFM_REFUSED = new Set([4, 9, 14, 15])

export const lastfmReady = (env: Net["env"] = process.env) => Boolean(env.LASTFM_API_KEY && env.LASTFM_API_SECRET)

/** https://www.last.fm/api/webauth: all fields by name, then the secret. Last.fm wants MD5. */
export const lastfmSignature = (fields: Record<string, string>, secret: string) =>
  createHash("md5").update(Object.keys(fields).sort().map((name) => name + fields[name]).join("") + secret, "utf8").digest("hex")

const askLastfm = async (net: Net, method: string, fields: Record<string, string>) => {
  const env = envOf(net)
  const signed: Record<string, string> = { ...fields, method, api_key: env.LASTFM_API_KEY ?? "" }
  const body = new URLSearchParams({ ...signed, api_sig: lastfmSignature(signed, env.LASTFM_API_SECRET ?? ""), format: "json" })
  const answer = await send(net, LASTFM, { method: "POST", body })
  if (LASTFM_REFUSED.has(answer.body?.error)) throw new KeyRefused("lastfm")
  if (!answer.ok || answer.body?.error) throw new ServiceAway(`lastfm ${answer.status} ${answer.body?.error ?? ""}`)
  return answer.body
}

export const lastfmSignInUrl = (callback: string, net: Net = {}) =>
  `https://www.last.fm/api/auth/?${new URLSearchParams({ api_key: envOf(net).LASTFM_API_KEY ?? "", cb: callback })}`

export const lastfmSession = async (token: string, net: Net = {}) => {
  const { session } = await askLastfm(net, "auth.getSession", { token })
  if (!session?.key || !session?.name) throw new ServiceAway("lastfm without session")
  return { username: String(session.name), key: String(session.key) }
}

export const lastfmScrobble = (key: string, heard: Heard, net: Net = {}) =>
  askLastfm(net, "track.scrobble", { sk: key, artist: heard.artist, track: heard.track, timestamp: String(heard.startedAt), duration: String(heard.seconds), chosenByUser: heard.own ? "1" : "0" })

// ---------------------------------------------------------------- ListenBrainz
const LISTENBRAINZ = "https://api.listenbrainz.org/1"

export const listenbrainzUser = async (token: string, net: Net = {}) => {
  const answer = await send(net, `${LISTENBRAINZ}/validate-token`, { headers: { Authorization: `Token ${token}` } })
  if (answer.status === 401 || answer.body?.valid === false) throw new KeyRefused("listenbrainz")
  if (!answer.ok || !answer.body?.user_name) throw new ServiceAway(`listenbrainz ${answer.status}`)
  return String(answer.body.user_name)
}

export const listenbrainzSubmit = async (token: string, heard: Heard, net: Net = {}) => {
  const listen = {
    listened_at: heard.startedAt,
    track_metadata: {
      artist_name: heard.artist,
      track_name: heard.track,
      additional_info: { media_player: "Discord", submission_client: "VectoBeat", duration_ms: heard.seconds * 1000, ...(heard.uri ? { origin_url: heard.uri } : {}) },
    },
  }
  const answer = await send(net, `${LISTENBRAINZ}/submit-listens`, {
    method: "POST",
    headers: { Authorization: `Token ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ listen_type: "single", payload: [listen] }),
  })
  if (answer.status === 401) throw new KeyRefused("listenbrainz")
  if (!answer.ok) throw new ServiceAway(`listenbrainz ${answer.status}`)
}

// ---------------------------------------------------------------- Twitch
const TWITCH_ID = "https://id.twitch.tv/oauth2"
const TWITCH_API = "https://api.twitch.tv/helix"
/** Writing in the chat as the person who connected it, nothing else. */
export const TWITCH_SCOPE = "user:write:chat"
export type TwitchKeys = { access: string; refresh: string; userId: string; /** Twitch wants the key checked every hour while it is in use. */ checkedAt: number }

export const twitchReady = (env: Net["env"] = process.env) => Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET)

export const twitchSignInUrl = (callback: string, state: string, net: Net = {}) =>
  `${TWITCH_ID}/authorize?${new URLSearchParams({ client_id: envOf(net).TWITCH_CLIENT_ID ?? "", redirect_uri: callback, response_type: "code", scope: TWITCH_SCOPE, state })}`

const twitchToken = async (net: Net, fields: Record<string, string>) => {
  const env = envOf(net)
  const body = new URLSearchParams({ client_id: env.TWITCH_CLIENT_ID ?? "", client_secret: env.TWITCH_CLIENT_SECRET ?? "", ...fields })
  const answer = await send(net, `${TWITCH_ID}/token`, { method: "POST", body })
  if (answer.status === 400 || answer.status === 401) throw new KeyRefused("twitch")
  if (!answer.ok || !answer.body?.access_token) throw new ServiceAway(`twitch ${answer.status}`)
  return { access: String(answer.body.access_token), refresh: String(answer.body.refresh_token ?? fields.refresh_token ?? "") }
}

const twitchCheck = async (net: Net, access: string) => {
  const answer = await send(net, `${TWITCH_ID}/validate`, { headers: { Authorization: `OAuth ${access}` } })
  if (answer.status === 401) return null
  if (!answer.ok) throw new ServiceAway(`twitch ${answer.status}`)
  return { userId: String(answer.body.user_id), username: String(answer.body.login) }
}

export const twitchSignIn = async (code: string, callback: string, net: Net = {}): Promise<{ username: string; keys: TwitchKeys }> => {
  const token = await twitchToken(net, { grant_type: "authorization_code", code, redirect_uri: callback })
  const account = await twitchCheck(net, token.access)
  if (!account) throw new KeyRefused("twitch")
  return { username: account.username, keys: { ...token, userId: account.userId, checkedAt: Date.now() } }
}

/** Writes one line in the chat. Returns new keys if the old ones had run out. */
export const twitchSay = async (keys: TwitchKeys, message: string, net: Net = {}): Promise<TwitchKeys | null> => {
  let used = keys
  let renewed: TwitchKeys | null = null
  const renew = async () => {
    renewed = used = { ...used, ...(await twitchToken(net, { grant_type: "refresh_token", refresh_token: used.refresh })), checkedAt: Date.now() }
  }
  if (Date.now() - keys.checkedAt > 3_600_000) {
    if (await twitchCheck(net, keys.access)) renewed = used = { ...keys, checkedAt: Date.now() }
    else await renew()
  }
  const say = () =>
    send(net, `${TWITCH_API}/chat/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${used.access}`, "Client-Id": envOf(net).TWITCH_CLIENT_ID ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ broadcaster_id: used.userId, sender_id: used.userId, message: message.slice(0, 500) }),
    })
  let answer = await say()
  if (answer.status === 401) {
    await renew()
    answer = await say()
  }
  if (answer.status === 401 || answer.status === 403) throw new KeyRefused("twitch")
  if (!answer.ok) throw new ServiceAway(`twitch ${answer.status}`)
  return renewed
}

export const twitchSignOut = async (keys: TwitchKeys, net: Net = {}) => {
  await send(net, `${TWITCH_ID}/revoke`, { method: "POST", body: new URLSearchParams({ client_id: envOf(net).TWITCH_CLIENT_ID ?? "", token: keys.access }) }).catch(() => undefined)
}
