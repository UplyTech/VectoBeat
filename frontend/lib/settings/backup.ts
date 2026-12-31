import { createCipheriv, createDecipheriv, randomBytes, scrypt, type ScryptOptions } from "node:crypto"
import { TeamError } from "../team/errors"
import { problemOf, settingOf, SETTINGS } from "./catalog"
import type { Wish } from "./store"

/** All settings in one file, locked with a password (scrypt, AES-256-GCM). It opens on any installation, without DATA_ENCRYPTION_KEY. */
const FORMAT = "vectobeat-settings"
const VERSION = 1
// Fixed and not read from the file: a foreign file could otherwise ask for any amount of memory.
const COST: ScryptOptions = { N: 2 ** 16, r: 8, p: 1, maxmem: 128 * 1024 * 1024 }
export const PASSWORD_LENGTH = { min: 12, max: 200 }
const HEADER = Buffer.from(`${FORMAT}/${VERSION}`)

const keyFrom = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => scrypt(password.normalize("NFKC"), salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key))))

const passwordOf = (value: unknown) => {
  if (typeof value !== "string" || value.length < PASSWORD_LENGTH.min || value.length > PASSWORD_LENGTH.max) throw new TeamError(400, "password_length")
  return value
}

export const makeBackup = async (values: Record<string, string>, password: unknown, now = new Date()) => {
  const [secret, salt, iv] = [passwordOf(password), randomBytes(16), randomBytes(12)]
  const cipher = createCipheriv("aes-256-gcm", await keyFrom(secret, salt), iv, { authTagLength: 16 })
  cipher.setAAD(HEADER)
  const data = Buffer.concat([cipher.update(JSON.stringify({ at: now.toISOString(), values }), "utf8"), cipher.final()])
  return { format: FORMAT, version: VERSION, salt: salt.toString("base64"), iv: iv.toString("base64"), tag: cipher.getAuthTag().toString("base64"), data: data.toString("base64") }
}

/** Changes that lead from the present values to those in the file. What the catalog no longer knows or accepts is left out and named. */
export const readBackup = async (file: unknown, password: unknown, now: Record<string, string>): Promise<{ wishes: Wish[]; left: string[] }> => {
  const secret = passwordOf(password)
  const box = (file && typeof file === "object" ? file : {}) as Record<string, unknown>
  const [salt, iv, tag, data] = ["salt", "iv", "tag", "data"].map((name) => Buffer.from(typeof box[name] === "string" ? (box[name] as string) : "", "base64"))
  if (box.format !== FORMAT || box.version !== VERSION || salt.length !== 16 || iv.length !== 12 || tag.length !== 16 || !data.length) throw new TeamError(400, "backup_unknown")
  const key = await keyFrom(secret, salt)
  let values: Record<string, unknown>
  try {
    const decipher = createDecipheriv("aes-256-gcm", key, iv, { authTagLength: 16 })
    decipher.setAAD(HEADER)
    decipher.setAuthTag(tag)
    values = JSON.parse(Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8")).values ?? {}
  } catch {
    throw new TeamError(400, "backup_locked")
  }
  const fits = (key: string) => {
    const entry = settingOf(key)
    return Boolean(entry && typeof values[key] === "string" && values[key] && !problemOf(entry, values[key] as string))
  }
  const names = Object.keys(values)
  const wishes = [
    ...names.filter((name) => fits(name) && now[name] !== values[name]).map((name) => ({ key: name, value: values[name] as string })),
    ...SETTINGS.filter((entry) => now[entry.key] && !names.includes(entry.key)).map((entry) => ({ key: entry.key, value: null })),
  ]
  return { wishes, left: names.filter((name) => !fits(name)).map((name) => name.slice(0, 64)).slice(0, 50) }
}
