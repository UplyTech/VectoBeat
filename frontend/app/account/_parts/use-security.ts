/** The second step at the sign-in. */
import { useText } from "@/lib/ui-language"
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import type { SecurityState } from "./types"
import { SECURITY_DEFAULTS } from "./defaults"

export const useSecurity = ({ formData, saved, say }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  saved: (back?: () => unknown) => void
  say: (message: string, undo?: () => unknown) => void
}) => {
  const text = useText()

  const [security, setSecurity] = useState<SecurityState>(() => ({ ...SECURITY_DEFAULTS }))
  const [securityLoading, setSecurityLoading] = useState(true)
  const [turningOff, setTurningOff] = useState(false)
  const [securitySaving, setSecuritySaving] = useState(false)
  const [securityError, setSecurityError] = useState<string | null>(null)

  const fetchSecurity = useCallback(async (discordId: string) => {
    setSecurityLoading(true)
    setSecurityError(null)
    try {
      const response = await fetch(`/api/account/security?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Failed to load security settings")
      const data = await response.json()
      setSecurity({
        ...SECURITY_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load security settings", error)
      setSecurityError("Unable to load security settings")
    } finally {
      setSecurityLoading(false)
    }
  }, [])

  const handleSecurityUpdate = async (updates: { loginAlerts: boolean }, undoable = true) => {
    if (!formData.discordId) return
    setSecurity((prev) => ({ ...prev, ...updates }))
    setSecurityError(null)
    try {
      const response = await fetch("/api/account/security", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: formData.discordId, ...updates, lastPasswordChange: SECURITY_DEFAULTS.lastPasswordChange }),
      })
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Failed to update security settings")
      saved(undoable ? () => handleSecurityUpdate({ loginAlerts: !updates.loginAlerts }, false) : undefined)
    } catch (error) {
      logError("Failed to update security settings", error)
      setSecurity((prev) => ({ ...prev, loginAlerts: !updates.loginAlerts }))
      setSecurityError("That was not saved. Please try again.")
    }
  }

  // Switching off needs a current code, checked on the server.
  const handleTwoFactorOff = async (code: string) => {
    if (!formData.discordId) return
    setSecuritySaving(true)
    setSecurityError(null)
    try {
      const response = await fetch("/api/account/security", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: formData.discordId, twoFactorEnabled: false, code: code.trim() }),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || "Failed to turn off 2FA")
      setSecurity((prev) => ({ ...prev, twoFactorEnabled: false }))
      setTurningOff(false)
      say(text({ en: "The second step is switched off.", de: "Der zweite Schritt ist ausgeschaltet." }))
    } catch (error) {
      logError("Failed to turn off 2FA", error)
      setSecurityError(error instanceof Error ? error.message : "Failed to turn off 2FA")
    } finally {
      setSecuritySaving(false)
    }
  }

  return {
    fetchSecurity, securityError, securityLoading, security, setTurningOff,
    turningOff, securitySaving, handleTwoFactorOff, handleSecurityUpdate,
  }
}
