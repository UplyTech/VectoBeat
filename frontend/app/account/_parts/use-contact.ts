/** The address for mails. */
import { useState, useCallback, type Dispatch, type SetStateAction } from "react"
import { logError } from "@/lib/utils/error-handling"

export const useContact = ({ setFormData, formData, saved }: {
  setFormData: Dispatch<SetStateAction<{ email: string; username: string; phone: string; discordId: string; }>>
  formData: { email: string; username: string; phone: string; discordId: string; }
  saved: (back?: () => unknown) => void
}) => {
  const [contactLoading, setContactLoading] = useState(false)
  const [contactSaving, setContactSaving] = useState(false)
  const [contactError, setContactError] = useState<string | null>(null)


  const fetchContactInfo = useCallback(async (discordId: string) => {
    setContactLoading(true)
    setContactError(null)
    try {
      const response = await fetch(`/api/account/contact?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load contact info")
      }
      const data = await response.json()
      setFormData((prev) => ({
        ...prev,
        email: data.email || prev.email,
        phone: data.phone || prev.phone,
      }))
    } catch (error) {
      logError("Failed to load contact info", error)
      setContactError("Unable to load contact information")
    } finally {
      setContactLoading(false)
    }
  }, [])

  const handleSaveContact = async (phone: string, undoable = true) => {
    if (!formData.discordId) return
    const before = formData.phone ?? ""
    setContactSaving(true)
    setContactError(null)
    try {
      const response = await fetch("/api/account/contact", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId: formData.discordId, phone }),
      })
      if (!response.ok) throw new Error((await response.json().catch(() => ({}))).error || "Failed to save contact info")
      setFormData((prev) => ({ ...prev, phone }))
      saved(undoable ? () => handleSaveContact(before, false) : undefined)
    } catch (error) {
      logError("Failed to save contact info", error)
      setContactError("That was not saved. Please try again.")
    } finally {
      setContactSaving(false)
    }
  }

  return { fetchContactInfo, contactSaving, contactLoading, handleSaveContact, contactError }
}
