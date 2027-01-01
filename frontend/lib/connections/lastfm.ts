/** Last.fm. */
import { createHash } from "node:crypto"
import { settingsEnv } from "../settings"
import { envOf, send, KeyRefused, ServiceAway, type Net, type Heard } from "./net"

// ---------------------------------------------------------------- Last.fm
const LASTFM = "https://ws.audioscrobbler.com/2.0/"

/** 4 and 9: the person has taken the permission back. 14 and 15: the token of the sign-in is no longer good. */
const LASTFM_REFUSED = new Set([4, 9, 14, 15])

export const lastfmReady = (env: Net["env"] = settingsEnv()) => Boolean(env.LASTFM_API_KEY && env.LASTFM_API_SECRET)

/** https://www.last.fm/api/webauth: all fields by name, then the secret. Last.fm wants MD5. */
export const lastfmSignature = (fields: Record<string, string>, secret: string) =>
  // codeql[js/weak-cryptographic-algorithm]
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
