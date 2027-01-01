/** Language and address of the invoice. */
import { useText } from "@/lib/ui-language"
import { isUiLanguage } from "@/lib/i18n/languages"
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import { PREFERENCE_DEFAULTS } from "./defaults"

export const usePreferences = ({ formData, setUiLanguage, say }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  setUiLanguage: (language: import("@/lib/ui-language").UiLanguage) => void
  say: (message: string, undo?: () => unknown) => void
}) => {
  const text = useText()

  const [preferences, setPreferences] = useState(() => ({ ...PREFERENCE_DEFAULTS }))
  const [languageSaving, setLanguageSaving] = useState(false)
  const [languageError, setLanguageError] = useState<string | null>(null)
  const [billingSaving, setBillingSaving] = useState(false)
  const [billingError, setBillingError] = useState<string | null>(null)

  const fetchPreferences = useCallback(async (discordId: string) => {
    try {
      const response = await fetch(`/api/preferences?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load preferences")
      }
      const data = await response.json()
      setPreferences({
        ...PREFERENCE_DEFAULTS,
        ...data,
      })
    } catch (error) {
      logError("Failed to load preferences", error)
    }
  }, [])

  const handleLanguageChange = useCallback(
    async (value: string) => {
      if (!formData.discordId) return
      setLanguageSaving(true)
      setLanguageError(null)
      try {
        const response = await fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            preferredLanguage: value,
          }),
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to update language preference")
        }
        setPreferences((prev) => ({ ...prev, preferredLanguage: value }))
        if (isUiLanguage(value)) setUiLanguage(value)
      } catch (error) {
        logError("Failed to update language preference", error)
        setLanguageError("Failed to update language")
      } finally {
        setLanguageSaving(false)
      }
    },
    [formData.discordId, setUiLanguage],
  )

  const handleBillingPreferenceSave = useCallback(async () => {
    if (!formData.discordId) return
    setBillingSaving(true)
    setBillingError(null)
    try {
      const response = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordId: formData.discordId,
          fullName: preferences.fullName || "",
          birthDate: preferences.birthDate || "",
          addressCountry: preferences.addressCountry || "",
          addressState: preferences.addressState || "",
          addressCity: preferences.addressCity || "",
          addressStreet: preferences.addressStreet || "",
          addressHouseNumber: preferences.addressHouseNumber || "",
          addressPostalCode: preferences.addressPostalCode || "",
        }),
      })
      if (!response.ok) {
        const payload = await response.json()
        throw new Error(payload.error || "Failed to save billing details")
      }
      say(text({ en: "Saved.", de: "Gespeichert." }))
    } catch (error) {
      logError("Failed to save billing details", error)
      setBillingError("Could not save billing details.")
    } finally {
      setBillingSaving(false)
    }
  }, [formData.discordId, preferences, say, text])

  return {
    fetchPreferences, preferences, setPreferences, languageSaving, handleLanguageChange,
    languageError, handleBillingPreferenceSave, billingSaving, billingError,
  }
}
