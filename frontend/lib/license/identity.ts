/**
 * What the licence of a website is bound to: its address and the Discord application people sign in with.
 * Both stay the same when the server or the container changes, and a copy somewhere else has another address.
 */
import { createHash } from "node:crypto"
import { isOwnNetwork } from "./own-network"

export type Env = Record<string, string | undefined>

/** The host of the website from NEXT_PUBLIC_URL, null without a usable one. */
export const websiteHost = (env: Env): string | null => {
  try {
    return new URL(env.NEXT_PUBLIC_URL?.trim() ?? "").hostname.toLowerCase() || null
  } catch {
    return null
  }
}

/** Whether the website is meant for everybody. On the own computer nobody needs a licence. */
export const isPublicWebsite = (env: Env) => {
  const host = websiteHost(env)
  return host !== null && !isOwnNetwork(host)
}

export const identity = (env: Env) => {
  const host = websiteHost(env) ?? "localhost"
  const application = env.DISCORD_CLIENT_ID?.trim() || env.NEXT_PUBLIC_DISCORD_CLIENT_ID?.trim() || ""
  return {
    fingerprint: createHash("sha256").update(`vectobeat:web:${host}:${application}`).digest("hex"),
    components: {},
    name: `VectoBeat website ${host}`,
    platform: "web",
  }
}
