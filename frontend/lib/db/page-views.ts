/** Visits of pages, without addresses of people. */
import crypto from "crypto"
import { normalizeStringWithLength, normalizeOptionalString } from "../utils/normalization"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { parseReferrerForStorage } from "./referrers"

/**
 * Page views keep a keyed hash of the IP (HMAC-SHA256, key from
 * PAGEVIEW_IP_HMAC_SECRET) to count distinct visitors. An unsalted SHA-256
 * can be reversed by hashing every IPv4 address; the HMAC cannot without the
 * key. Without a key nothing is stored.
 */
export const hashPageViewIp = (ip?: string | null) => {
  const key = process.env.PAGEVIEW_IP_HMAC_SECRET
  if (!ip || !key) return null
  return crypto.createHmac("sha256", key).update(ip).digest("hex")
}

export const recordSitePageView = async ({
  path,
  referrer,
  userAgent,
  country,
  ip,
}: {
  path: string
  referrer?: string | null
  userAgent?: string | null
  country?: string | null
  ip?: string | null
}) => {
  try {
    const db = getPool()
    if (!db) return
    // R6-3: never store query strings or fragments; they can carry session
    // tokens or personal data.
    const withoutQuery = (value: string) => value.split(/[?#]/)[0]
    const cleanReferrer = referrer ? withoutQuery(referrer) : null
    const { host: referrerHost, path: referrerPath } = parseReferrerForStorage(cleanReferrer)
    const normalizedPath = normalizeStringWithLength(withoutQuery(path) || "/", 191)
    const normalizedReferrer = normalizeOptionalString(cleanReferrer, 190)
    const normalizedReferrerPath = normalizeOptionalString(referrerPath, 191)

    await db.sitePageView.create({
      data: {
        path: normalizedPath,
        referrer: normalizedReferrer,
        referrerHost,
        referrerPath: normalizedReferrerPath,
        userAgent: userAgent ? userAgent.slice(0, 500) : null,
        country: country ? country.slice(0, 8) : null,
        ipHash: hashPageViewIp(ip),
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to record page view:", error)
  }
}
