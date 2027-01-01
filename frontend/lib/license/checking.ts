/** One check: the stored licence, the licence server, and what follows from both. */
import { createHash } from "node:crypto"
import path from "node:path"
import { ApiError, FileStorage, InvalidKeyError, LicenseClient, LicenseError } from "@uplytech/license-client"
import { isRefusal, standing, type Standing } from "./decision"
import { identity, type Env } from "./identity"
import { publicKeys } from "./keys"

export const PRODUCT = "vectobeat-server"
const API = "https://api.uplytech.de"
// Lies in the volume with the uploads, so it survives a new container.
const folder = () => path.join(process.cwd(), "uploads", "licence")

export type Extra = { folder?: string; fetch?: typeof fetch; now?: () => Date }

/** A new licence key gets a file of its own, so that an old licence does not count for it. */
export const createClient = (env: Env, version: string, extra: Extra = {}) =>
  new LicenseClient({
    apiBaseUrl: env.LICENSE_API_URL?.trim() || API,
    productSlug: PRODUCT,
    appVersion: version,
    publicKeys: publicKeys(env),
    storage: new FileStorage(path.join(extra.folder ?? folder(), `licence-${createHash("sha256").update(keyOf(env)).digest("hex").slice(0, 12)}.sealed`)),
    device: identity(env),
    requestTimeoutMs: 8000,
    fetch: extra.fetch,
    now: extra.now,
  })

export const keyOf = (env: Env) => env.VECTOBEAT_LICENSE_KEY?.trim() ?? ""

type Answer = { refused: string | null; unreachable: boolean }

const ask = async (question: () => Promise<unknown>): Promise<Answer> => {
  try {
    await question()
    return { refused: null, unreachable: false }
  } catch (error) {
    if (error instanceof InvalidKeyError) return { refused: "invalid_key", unreachable: false }
    if (error instanceof ApiError && isRefusal(error)) return { refused: error.code, unreachable: false }
    if (error instanceof LicenseError) return { refused: null, unreachable: true }
    console.warn("[VectoBeat] The licence cannot be stored:", error instanceof Error ? error.name : "unknown")
    return { refused: null, unreachable: false }
  }
}

export const check = async (client: LicenseClient, key: string, hasPublicKeys: boolean): Promise<Standing> => {
  if (!key) return { public: false, reason: "no_key", worry: null }
  if (!hasPublicKeys) return { public: false, reason: "no_public_key", worry: "locked" }
  const now = await client.load()
  const stored = now.state !== "NOT_ACTIVATED"
  let answer: Answer = stored && now.shouldCheckIn ? await ask(() => client.heartbeat()) : { refused: null, unreachable: false }
  // No licence yet, or the server no longer wants the stored one. The key decides.
  if (answer.refused || !stored) answer = await ask(() => client.activate(key))
  // Also when the answer had no signature at all.
  const refused = answer.refused ?? (client.snapshot && !client.verifyCachedSignature() ? "bad_signature" : null)
  if (!refused) return standing(client.evaluation.state, answer.unreachable)
  await client.reset()
  return { public: false, reason: refused, worry: "locked" }
}
