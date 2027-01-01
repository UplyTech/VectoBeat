/** Codes for the case that the phone is gone. */
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"

export const useBackupCodes = ({ formData, authToken, fetchSecurity }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  authToken: string | null
  fetchSecurity: (discordId: string) => Promise<void>
}) => {
  const [renewingCodes, setRenewingCodes] = useState(false)
  const [backupCodes, setBackupCodes] = useState<string[]>([])
  const [backupCodesLoading, setBackupCodesLoading] = useState(false)
  const [backupCodesError, setBackupCodesError] = useState<string | null>(null)

  const handleRegenerateBackupCodes = useCallback(async (code: string) => {
    if (!formData.discordId) {
      setBackupCodesError("Unable to regenerate backup codes right now.")
      return
    }
    setBackupCodesLoading(true)
    setBackupCodesError(null)
    try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const response = await fetch("/api/account/security/backup-codes", {
          method: "POST",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId: formData.discordId, code: code.trim() }),
        })
      if (!response.ok) {
        const payload = await response.json()
        throw new Error(payload.error || "Failed to regenerate backup codes")
      }
      const data = await response.json()
      setBackupCodes(Array.isArray(data.codes) ? data.codes : [])
      setRenewingCodes(false)
      fetchSecurity(formData.discordId)
    } catch (error) {
      logError("Failed to regenerate backup codes", error)
      setBackupCodesError(error instanceof Error ? error.message : "Failed to regenerate backup codes")
    } finally {
      setBackupCodesLoading(false)
    }
  }, [formData.discordId, authToken, fetchSecurity])

  const handleDownloadBackupCodes = useCallback(() => {
    if (!backupCodes.length) return
    const blob = new Blob([backupCodes.join("\n")], { type: "text/plain" })
    const url = window.URL.createObjectURL(blob)
    const anchor = document.createElement("a")
    anchor.href = url
    anchor.download = "vectobeat-backup-codes.txt"
    anchor.click()
    window.URL.revokeObjectURL(url)
  }, [backupCodes])

  return {
    backupCodes, handleDownloadBackupCodes, setRenewingCodes, renewingCodes,
    backupCodesLoading, handleRegenerateBackupCodes, backupCodesError,
  }
}
