/** Applies, takes back and stores a choice. */
import { useCallback, useEffect, useRef, type Dispatch, type SetStateAction } from "react"
import { apiClient } from "@/lib/api-client"
import type { SessionInfo } from "./shared"
import { syncConsent, clearConsentCookie, defaultConsent, type SyncResult, type ConsentPreferences } from "./consent"

export const useConsentSteps = (sessionInfo: SessionInfo | null, setSyncError: Dispatch<SetStateAction<boolean>>) => {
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

  return { pushProfileConsentRef, enforceConsent, revokeConsent, pushProfileConsent }
}
