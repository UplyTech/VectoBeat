// Shared consent helpers for the cookie banner and the "Cookie settings" link.

export const OPEN_CONSENT_EVENT = "vectobeat:open-consent"

// Opens the cookie banner again. Works for signed-out visitors as well, since the
// banner keeps the decision in localStorage.
export const openConsentSettings = () => {
  if (typeof document === "undefined") return
  document.dispatchEvent(new CustomEvent(OPEN_CONSENT_EVENT))
}

export type LocalConsentRecord = {
  analytics: boolean
  // Browser clock when the visitor made the decision.
  acceptedAt: number
  // Server `updatedAt` of the privacy row right after the last sync, if any.
  serverUpdatedAt?: string | null
}

export type ServerConsentRecord = {
  analytics: boolean
  updatedAt: string | null
}

const parseTime = (value: string | null | undefined) => {
  if (!value) return Number.NaN
  return Date.parse(value)
}

/**
 * Decides which of two differing consent decisions is newer.
 *
 * - The server has no timestamp (no stored row): the local decision wins.
 * - The browser synced with the server before: compare the two server times,
 *   which avoids clock skew between browser and server. If the server row
 *   changed since that sync (e.g. a revocation in the account settings), the
 *   server wins.
 * - Otherwise compare the local decision time with the server time.
 */
export const resolveConsentConflict = (
  local: LocalConsentRecord,
  server: ServerConsentRecord,
): "local" | "server" => {
  if (local.analytics === server.analytics) return "local"
  const serverTime = parseTime(server.updatedAt)
  if (!Number.isFinite(serverTime)) return "local"
  const syncedTime = parseTime(local.serverUpdatedAt)
  if (Number.isFinite(syncedTime)) {
    return serverTime > syncedTime ? "server" : "local"
  }
  return serverTime > local.acceptedAt ? "server" : "local"
}
