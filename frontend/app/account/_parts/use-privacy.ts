/** What others may see, and the own data. */
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import type { PrivacyState } from "./types"
import { PRIVACY_DEFAULTS } from "./defaults"

export const usePrivacy = ({ formData, saved, authToken }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  saved: (back?: () => unknown) => void
  authToken: string | null
}) => {
  const [privacy, setPrivacy] = useState<PrivacyState>(() => ({ ...PRIVACY_DEFAULTS }))
  const [privacyLoading, setPrivacyLoading] = useState(true)
  const [privacyError, setPrivacyError] = useState<string | null>(null)
  const [downloadingData, setDownloadingData] = useState(false)

  const fetchPrivacy = useCallback(async (discordId: string) => {
    setPrivacyLoading(true)
    setPrivacyError(null)
    try {
      const response = await fetch(`/api/account/privacy?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Failed to load privacy settings")
      const data = await response.json()
      setPrivacy({
        ...PRIVACY_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load privacy settings", error)
      setPrivacyError("Unable to load privacy settings")
    } finally {
      setPrivacyLoading(false)
    }
  }, [])

  const handlePrivacyToggle = async (key: keyof PrivacyState, value: boolean, undoable = true) => {
      if (!formData.discordId) return
      setPrivacy((prev) => ({ ...prev, [key]: value }))
      setPrivacyError(null)
      try {
        const response = await fetch("/api/account/privacy", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            [key]: value,
          }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}))
          throw new Error(payload.error || "Failed to update privacy settings")
        }
        saved(undoable ? () => handlePrivacyToggle(key, !value, false) : undefined)
      } catch (error) {
        logError("Failed to update privacy settings", error)
        // Not stored: show the value that is actually saved again.
        setPrivacy((prev) => ({ ...prev, [key]: !value }))
        setPrivacyError("Failed to save privacy settings")
      }
    }

  const handleDownloadData = useCallback(async (format: "pdf" | "json" = "pdf") => {
    if (!formData.discordId) {
      setPrivacyError("You must be signed in to download your data.")
      return
    }
    setDownloadingData(true)
    setPrivacyError(null)
    try {
      const headers: Record<string, string> = {}
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const formatQuery = format === "json" ? "&format=json" : ""
      const response = await fetch(`/api/account/export?discordId=${formData.discordId}${formatQuery}`, {
        headers: Object.keys(headers).length ? headers : undefined,
        credentials: "include",
      })
      if (!response.ok) {
        throw new Error("Failed to generate export")
      }
      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = `vectobeat-data-${formData.discordId}.${format}`
      anchor.click()
      window.URL.revokeObjectURL(url)
    } catch (error) {
      logError("Failed to download export", error)
      setPrivacyError("Unable to download your data export")
    } finally {
      setDownloadingData(false)
    }
  }, [formData.discordId, authToken])

  return { fetchPrivacy, privacy, privacyLoading, handlePrivacyToggle, privacyError, handleDownloadData, downloadingData }
}
