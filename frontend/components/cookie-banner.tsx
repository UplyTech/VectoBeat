"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { COOKIE_BANNER_COPY } from "@/lib/cookie-banner-copy"
import { CountrySelect } from "@/components/site/country-select"
import { LanguageSwitch } from "@/components/site/language-switch"
import { legalHref, useText, useUiLanguage } from "@/lib/ui-language"
import { apiClient } from "@/lib/api-client"
import { OPEN_CONSENT_EVENT, resolveConsentConflict, type LocalConsentRecord } from "@/lib/consent"

type ConsentPreferences = {
  analytics: boolean
}

type StoredConsent = LocalConsentRecord

type SyncResult = { ok: boolean; serverUpdatedAt: string | null }

type SessionInfo = {
  token: string
  discordId: string
}

declare global {
  interface Window {
    __vectobeatConsent?: ConsentPreferences
  }
}

const COOKIE_NAME = "vectobeat_cookie_consent"
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30 // 30 days
const CONSENT_INTERVAL_MS = COOKIE_MAX_AGE * 1000
const defaultConsent: ConsentPreferences = { analytics: false }

const readConsentCookie = (): StoredConsent | null => {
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

const writeConsentCookie = (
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

const clearConsentCookie = () => {
  if (typeof window === "undefined") return
  try {
    window.localStorage.removeItem(COOKIE_NAME)
  } catch (error) {
    console.error("[VectoBeat] Failed to clear consent:", error)
  }
}

const syncConsent = (consent: ConsentPreferences) => {
  if (typeof window !== "undefined") {
    window.__vectobeatConsent = consent
    document.dispatchEvent(
      new CustomEvent("vectobeat:consent", {
        detail: consent,
      }),
    )
  }
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false)
  const box = useRef<HTMLElement>(null)
  // Set when the question was opened by hand: the focus moves in and later back to that button.
  const opener = useRef<HTMLElement | null>(null)
  const uiLanguage = useUiLanguage()
  const text = useText()
  const copy = text(COOKIE_BANNER_COPY)
  const [mounted, setMounted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null)

  const pushProfileConsent = useCallback(
    async (
      analyticsValue: boolean,
      options?: { silent?: boolean; sessionOverride?: SessionInfo | null },
    ): Promise<SyncResult> => {
      const sessionPayload = options?.sessionOverride ?? sessionInfo
      if (!sessionPayload) {
        if (!options?.silent) {
          setSyncError(false)
        }
        return { ok: true, serverUpdatedAt: null }
      }

      try {
        const saved = await apiClient<any>("/api/account/privacy", {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${sessionPayload.token}`,
          },
          body: JSON.stringify({
            discordId: sessionPayload.discordId,
            analyticsOptIn: analyticsValue,
          }),
          cache: "no-store",
        })

        if (saved?.saved === false) {
          throw new Error("privacy_not_saved")
        }

        if (!options?.silent) {
          setSyncError(false)
        }

        return { ok: true, serverUpdatedAt: typeof saved?.updatedAt === "string" ? saved.updatedAt : null }
      } catch (error) {
        console.error("[VectoBeat] Failed to sync analytics consent:", error)
        if (!options?.silent) {
          setSyncError(true)
        }
        return { ok: false, serverUpdatedAt: null }
      }
    },
    [sessionInfo],
  )

  const pushProfileConsentRef = useRef<typeof pushProfileConsent | null>(null)

  // Applies a consent that is already stored. Storing happens in commitConsent, so a
  // declined analytics choice stays recorded and the banner does not come back on
  // every page load.
  const enforceConsent = useCallback((value: ConsentPreferences) => {
    syncConsent(value)
  }, [])

  const revokeConsent = useCallback(() => {
    clearConsentCookie()
    syncConsent(defaultConsent)
  }, [])

  useEffect(() => {
    pushProfileConsentRef.current = pushProfileConsent
  }, [pushProfileConsent])

  useEffect(() => {
    let cancelled = false

    const initializeConsent = async () => {
      const stored = readConsentCookie()
      const shouldShowBanner = !stored
      let baseline: ConsentPreferences = stored ? { analytics: stored.analytics } : defaultConsent

      if (typeof window !== "undefined") {
        const token = localStorage.getItem("discord_token")
        const discordId = localStorage.getItem("discord_user_id")
        // The token is optional: without one the session cookie is used (R6-3).
        const sessionCandidate = discordId ? { token: token ?? "", discordId } : null
        if (!cancelled) {
          setSessionInfo(sessionCandidate)
        }

        if (sessionCandidate) {
          try {
            const payload = await apiClient<any>(
              `/api/account/privacy?discordId=${encodeURIComponent(sessionCandidate.discordId)}`,
              {
                headers: {
                  Authorization: `Bearer ${sessionCandidate.token}`,
                },
                cache: "no-store",
              },
            )
            if (typeof payload?.analyticsOptIn === "boolean") {
              const serverConsent = {
                analytics: Boolean(payload.analyticsOptIn),
                updatedAt: typeof payload.updatedAt === "string" ? payload.updatedAt : null,
              }
              if (stored) {
                // Values differ: the newer decision wins on both sides, so a
                // revocation in the account settings is not overwritten locally.
                const winner =
                  stored.analytics === serverConsent.analytics
                    ? null
                    : resolveConsentConflict(stored, serverConsent)
                if (winner === "server") {
                  baseline = { analytics: serverConsent.analytics }
                  const serverTime = Date.parse(serverConsent.updatedAt ?? "")
                  writeConsentCookie(baseline, {
                    acceptedAt: Number.isFinite(serverTime) ? Math.min(serverTime, Date.now()) : Date.now(),
                    serverUpdatedAt: serverConsent.updatedAt,
                  })
                } else if (winner === "local") {
                  const syncFn = pushProfileConsentRef.current
                  if (syncFn) {
                    const result = await syncFn(stored.analytics, {
                      silent: true,
                      sessionOverride: sessionCandidate,
                    })
                    if (result.ok && result.serverUpdatedAt) {
                      writeConsentCookie(stored, {
                        acceptedAt: stored.acceptedAt,
                        serverUpdatedAt: result.serverUpdatedAt,
                      })
                    }
                  }
                } else if (serverConsent.updatedAt && stored.serverUpdatedAt !== serverConsent.updatedAt) {
                  // Same value: remember the server time for the next comparison.
                  writeConsentCookie(stored, {
                    acceptedAt: stored.acceptedAt,
                    serverUpdatedAt: serverConsent.updatedAt,
                  })
                }
              } else {
                baseline = { analytics: serverConsent.analytics }
              }
            }
          } catch (error) {
            console.error("[VectoBeat] Unable to load privacy settings:", error)
          }
        }
      }

      if (!cancelled) {
        if (stored) {
          enforceConsent(baseline)
        } else {
          revokeConsent()
        }
        // Keep the banner open if "Cookie settings" was clicked while loading.
        setVisible((open) => open || shouldShowBanner)
        setMounted(true)
      }
    }

    void initializeConsent()
    return () => {
      cancelled = true
    }
  }, [enforceConsent, revokeConsent])

  // "Cookie settings" in the footer reopens the banner. Showing it changes
  // nothing; the stored choice only changes when the visitor picks a button.
  useEffect(() => {
    const handleOpen = () => {
      setSyncError(false)
      opener.current = document.activeElement as HTMLElement | null
      setVisible(true)
      window.requestAnimationFrame(() => box.current?.focus())
    }
    document.addEventListener(OPEN_CONSENT_EVENT, handleOpen)
    return () => document.removeEventListener(OPEN_CONSENT_EVENT, handleOpen)
  }, [])

  const close = () => {
    setVisible(false)
    opener.current?.focus({ preventScroll: true })
    opener.current = null
  }

  async function commitConsent(next: ConsentPreferences) {
    setSaving(true)
    setSyncError(false)

    const synced = await pushProfileConsent(next.analytics)
    if (synced.ok) {
      writeConsentCookie(next, { serverUpdatedAt: synced.serverUpdatedAt })
      enforceConsent(next)
      close()
    } else if (!next.analytics) {
      // Not saved, so nothing is stored and the banner stays open. A decline
      // still applies for this page view: nothing is measured until it is saved.
      syncConsent(defaultConsent)
    }

    setSaving(false)
  }

  const handleDeclineAll = () => void commitConsent({ analytics: false })
  const handleAcceptAll = () => void commitConsent({ analytics: true })

  if (!mounted || !visible) {
    return null
  }

  return (
    <section
      ref={box}
      tabIndex={-1}
      data-cookie-question
      aria-labelledby="cookie-question"
      // Escape only puts away a question that already has an answer.
      onKeyDown={(event) => event.key === "Escape" && readConsentCookie() && close()}
      className="panel fixed inset-x-3 bottom-3 z-50 bg-card p-5 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[26rem] sm:p-6"
    >
      {/* The first visit also settles language and country, in the same small window. */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <LanguageSwitch />
        <CountrySelect className="min-w-0 flex-1" />
      </div>
      <p id="cookie-question" className="font-display text-xl font-extrabold">{copy.title}</p>
      <p className="mt-2 text-foreground/75">{copy.intro}</p>
      <details className="mt-2 text-sm text-foreground/65">
        <summary className="cursor-pointer py-1 font-semibold text-foreground/85">{text({ en: "What exactly is counted", de: "Was genau gezählt wird" })}</summary>
        <p className="mt-1">{copy.details}</p>
      </details>
      <p className="mt-1 text-sm text-foreground/65">
        {copy.change}{" "}
        <Link href={legalHref("/privacy", uiLanguage)} className="text-primary underline underline-offset-4">
          {copy.privacyLink}
        </Link>
      </p>
      {syncError && (
        <p className="mt-3 font-medium text-destructive" role="alert">
          {copy.syncError}
        </p>
      )}
      {/* Both answers look the same on purpose: saying no must be as easy as saying yes. */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" onClick={handleDeclineAll} disabled={saving} className="btn btn-line">
          {copy.decline}
        </button>
        <button type="button" onClick={handleAcceptAll} disabled={saving} className="btn btn-line">
          {copy.accept}
        </button>
      </div>
    </section>
  )
}
