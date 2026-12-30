import { createHash } from "node:crypto"
import { CommunityError, clean, community, isDiscordId, type Db } from "../community/core"
import { decryptJson, encryptJson } from "../encryption"
import { isUiLanguage } from "../i18n/languages"

/** Browsers that want to be told something. Everything is off until the person switches it on, one device at a time. */
export const PUSH_KINDS = ["next", "bot", "support", "evening"] as const
export type PushKind = (typeof PUSH_KINDS)[number]
export type Wants = Record<PushKind, boolean>
export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string } }

export const COLUMN = { next: "wantsNext", bot: "wantsBot", support: "wantsSupport", evening: "wantsEvening" } as const satisfies Record<PushKind, string>
const DEVICES = 10
const SERVERS = 50

/** Only the services of the browsers. Otherwise anybody could make our server call any address. */
const SERVICES = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /\.push\.apple\.com$/]

const isSubscription = (value: unknown): value is Subscription => {
  const given = value as Subscription | null
  if (typeof given?.endpoint !== "string" || given.endpoint.length > 1000) return false
  // An uncompressed point on P-256 and 16 random bytes, both as base64url.
  if (!/^[\w-]{86,88}={0,2}$/.test(given.keys?.p256dh ?? "") || !/^[\w-]{22}={0,2}$/.test(given.keys?.auth ?? "")) return false
  try {
    const url = new URL(given.endpoint)
    return url.protocol === "https:" && !url.port && SERVICES.some((service) => service.test(url.hostname))
  } catch {
    return false
  }
}

export const endpointHash = (endpoint: string) => createHash("sha256").update(endpoint).digest("hex")
export const subscriptionOf = (row: Db) => decryptJson<Subscription>({ payload: row.payload, iv: row.iv, tag: row.tag })

export const saveDevice = async (discordId: string, input: Db, db: Db = community()) => {
  if (!isSubscription(input.subscription)) throw new CommunityError("invalid_subscription")
  const { endpoint, keys } = input.subscription
  const wants = Object.fromEntries(PUSH_KINDS.map((kind) => [COLUMN[kind], input.wants?.[kind] === true]))
  const hash = endpointHash(endpoint)
  if (!Object.values(wants).some(Boolean)) {
    // Nothing wanted means nothing stored.
    await db.pushDevice.deleteMany({ where: { endpointHash: hash } })
    return null
  }
  const known: Db[] = await db.pushDevice.findMany({ where: { discordId } })
  if (known.length >= DEVICES && !known.some((row) => row.endpointHash === hash)) throw new CommunityError("too_many_devices", 409)
  const sealed = encryptJson({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } })
  if (!sealed) throw new CommunityError("no_encryption", 503)
  const data = {
    ...sealed,
    ...wants,
    discordId,
    label: clean(input.label, 80),
    language: isUiLanguage(input.language) ? input.language : "en",
    guildIds: (Array.isArray(input.guildIds) ? input.guildIds.filter(isDiscordId) : []).slice(0, SERVERS).join(","),
  }
  await db.pushDevice.upsert({ where: { endpointHash: hash }, create: { endpointHash: hash, ...data }, update: data })
  return hash
}

export const listDevices = async (discordId: string, db: Db = community()) =>
  (await db.pushDevice.findMany({ where: { discordId } })).map((row: Db) => ({
    /** Hash of its address, so that a browser finds itself in the list. */
    id: row.endpointHash as string,
    label: row.label as string,
    wants: Object.fromEntries(PUSH_KINDS.map((kind) => [kind, Boolean(row[COLUMN[kind]])])) as Wants,
    guildIds: String(row.guildIds ?? "").split(",").filter(Boolean),
    since: new Date(row.createdAt).toISOString(),
  }))
export type PushDevice = Awaited<ReturnType<typeof listDevices>>[number]

export const removeDevice = (discordId: string, id: string, db: Db = community()) => db.pushDevice.deleteMany({ where: { discordId, endpointHash: id } })
