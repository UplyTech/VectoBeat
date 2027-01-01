/** Reads and writes the choice. */
import type { LocalConsentRecord } from "@/lib/consent"

export type ConsentPreferences = {
  analytics: boolean
}

type StoredConsent = LocalConsentRecord

export type SyncResult = { ok: boolean; serverUpdatedAt: string | null }

const COOKIE_NAME = "vectobeat_cookie_consent"
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30

 // 30 days
const CONSENT_INTERVAL_MS = COOKIE_MAX_AGE * 1000

export const defaultConsent: ConsentPreferences = { analytics: false }

export const readConsentCookie = (): StoredConsent | null => {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(COOKIE_NAME)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (typeof parsed.analytics === "boolean" && typeof parsed.acceptedAt === "number") {
      if (Date.now() - parsed.acceptedAt > CONSENT_INTERVAL_MS) {
        return null
      }
      return {
        analytics: parsed.analytics,
        acceptedAt: parsed.acceptedAt,
        serverUpdatedAt: typeof parsed.serverUpdatedAt === "string" ? parsed.serverUpdatedAt : null,
      }
    }
    return null
  } catch {
    return null
  }
}

export const writeConsentCookie = (
  consent: ConsentPreferences,
  options: { acceptedAt?: number; serverUpdatedAt?: string | null } = {},
) => {
  if (typeof window === "undefined") return
  const record: StoredConsent = {
    analytics: consent.analytics,
    acceptedAt: options.acceptedAt ?? Date.now(),
    serverUpdatedAt: options.serverUpdatedAt ?? null,
  }
  try {
    window.localStorage.setItem(COOKIE_NAME, JSON.stringify(record))
  } catch (error) {
    console.error("[VectoBeat] Failed to persist consent:", error)
  }
}

export const clearConsentCookie = () => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(COOKIE_NAME)
  } catch (error) {
    console.error("[VectoBeat] Failed to clear consent:", error)
  }
}

export const syncConsent = (consent: ConsentPreferences) => {
  if (typeof window !== "undefined") {
    window.__vectobeatConsent = consent
    document.dispatchEvent(
      new CustomEvent("vectobeat:consent", {
        detail: consent,
      }),
    )
  }
}
