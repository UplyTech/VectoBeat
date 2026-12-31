import { createHash, randomBytes } from "node:crypto"
import { CommunityError, community, type Db } from "../community/core"
import { decryptJson, encryptJson } from "../encryption"

/** Where the keys of other services are kept: encrypted, one row per person or server and service. */
export type PersonService = "lastfm" | "listenbrainz"
export type ServerService = "twitch" | "overlay"
type Sealed = { payload: string; iv: string; tag: string }

const seal = (value: unknown): Sealed => {
  const sealed = encryptJson(value)
  // Without DATA_ENCRYPTION_KEY a key of somebody else's account is not stored at all.
  if (!sealed) throw new CommunityError("no_encryption", 503)
  return sealed
}
export const open = <T>(row: Sealed): T | null => decryptJson<T>(row)

// ---------------------------------------------------------------- persons
export const savePerson = (discordId: string, service: PersonService, username: string, key: string, db: Db = community()) => {
  const data = { ...seal({ key }), username: username.slice(0, 120), brokenAt: null }
  return db.userConnection.upsert({ where: { discordId_service: { discordId, service } }, create: { discordId, service, ...data }, update: data })
}

export type PersonConnection = { service: PersonService; username: string; broken: boolean; since: string }
export const listPerson = async (discordId: string, db: Db = community()): Promise<PersonConnection[]> =>
  (await db.userConnection.findMany({ where: { discordId } })).map((row: Db) => ({ service: row.service, username: row.username, broken: Boolean(row.brokenAt), since: new Date(row.createdAt).toISOString() }))

export const removePerson = (discordId: string, service: PersonService, db: Db = community()) => db.userConnection.deleteMany({ where: { discordId, service } })

// ---------------------------------------------------------------- servers
export const saveServer = (guildId: string, service: ServerService, createdBy: string, value: unknown, extra: { username?: string | null; lookupHash?: string | null } = {}, db: Db = community()) => {
  const data = { ...seal(value), createdBy, brokenAt: null, ...extra }
  return db.serverConnection.upsert({ where: { guildId_service: { guildId, service } }, create: { guildId, service, ...data }, update: data })
}

export const findServer = (guildId: string, service: ServerService, db: Db = community()): Promise<Db | null> => db.serverConnection.findFirst({ where: { guildId, service } })
export const removeServer = (guildId: string, service: ServerService, db: Db = community()) => db.serverConnection.deleteMany({ where: { guildId, service } })

// ---------------------------------------------------------------- the address of the overlay
export const hashOf = (secret: string) => createHash("sha256").update(secret).digest("hex")
const SECRET = /^[\w-]{32}$/

/** A new address. The one from before stops working. */
export const newOverlay = async (guildId: string, createdBy: string, db: Db = community()) => {
  const secret = randomBytes(24).toString("base64url")
  await saveServer(guildId, "overlay", createdBy, { secret }, { lookupHash: hashOf(secret) }, db)
  return secret
}

/** The server behind the address of an overlay, or null. */
export const guildOfOverlay = async (secret: string, db: Db = community()): Promise<string | null> =>
  SECRET.test(secret) ? ((await db.serverConnection.findFirst({ where: { lookupHash: hashOf(secret), service: "overlay" } }))?.guildId ?? null) : null
