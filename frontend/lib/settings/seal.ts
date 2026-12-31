import { decryptTextWithKey, deriveContextKey, encryptTextWithKey } from "../encryption"

/** Values at rest: AES-256-GCM, a key of its own from DATA_ENCRYPTION_KEY, and the name of the setting as additional data. */
const CONTEXT = "vectobeat/settings/v1"
export type Sealed = { payload: string; iv: string; tag: string }

let known: { secret: string; key: Buffer } | null = null
const keyNow = (): Buffer | null => {
  const secret = process.env.DATA_ENCRYPTION_KEY
  if (!secret) return null
  if (known?.secret !== secret) known = { secret, key: deriveContextKey(secret, CONTEXT) }
  return known.key
}

export const canSeal = () => Boolean(keyNow())

export const seal = (name: string, value: string): Sealed => {
  const key = keyNow()
  const sealed = key && encryptTextWithKey(value, key, name)
  if (!sealed) throw new Error("DATA_ENCRYPTION_KEY is missing")
  return sealed
}

/** Null when it was changed, belongs to another setting or was made with another key. */
export const unseal = (name: string, sealed: Partial<Record<keyof Sealed, string | null>> | null | undefined): string | null => {
  const key = keyNow()
  if (!key || !sealed?.payload || !sealed.iv || !sealed.tag) return null
  return decryptTextWithKey(sealed as Sealed, key, name)
}
