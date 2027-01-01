/** Whether the question has to be asked. */
import { useEffect, type Dispatch, type SetStateAction, type RefObject } from "react"
import { apiClient } from "@/lib/api-client"
import { resolveConsentConflict } from "@/lib/consent"
import type { SessionInfo } from "./shared"
import { readConsentCookie, defaultConsent, writeConsentCookie, type SyncResult, type ConsentPreferences } from "./consent"

export const useFirstQuestion = ({ setSessionInfo, pushProfileConsentRef, enforceConsent, revokeConsent, setVisible, setMounted }: {
  setSessionInfo: Dispatch<SetStateAction<SessionInfo | null>>
  pushProfileConsentRef: RefObject<((analyticsValue: boolean, options?: { silent?: boolean; sessionOverride?: SessionInfo | null; }) => Promise<SyncResult>) | null>
  enforceConsent: (value: ConsentPreferences) => void
  revokeConsent: () => void
  setVisible: Dispatch<SetStateAction<boolean>>
  setMounted: Dispatch<SetStateAction<boolean>>
}) => {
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
}
