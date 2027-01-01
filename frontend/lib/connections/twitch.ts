/** Twitch. */
import { settingsEnv } from "../settings"
import { envOf, send, KeyRefused, ServiceAway, type Net } from "./net"

// ---------------------------------------------------------------- Twitch
const TWITCH_ID = "https://id.twitch.tv/oauth2"

const TWITCH_API = "https://api.twitch.tv/helix"

/** Writing in the chat as the person who connected it, nothing else. */
export const TWITCH_SCOPE = "user:write:chat"

export type TwitchKeys = { access: string; refresh: string; userId: string; /** Twitch wants the key checked every hour while it is in use. */ checkedAt: number }

export const twitchReady = (env: Net["env"] = settingsEnv()) => Boolean(env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET)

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
