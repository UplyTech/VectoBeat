/** Deletes the account. */
import { useState, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import { PRIVACY_EMAIL } from "@/lib/legal/company"

export const useDeletion = ({ formData, authToken }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  authToken: string | null
}) => {
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteConfirmText, setDeleteConfirmText] = useState("")
  const [deletingAccount, setDeletingAccount] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // Account deletion (review M4): typed confirmation, server refuses while a paid plan runs.
  const handleDeleteAccount = useCallback(async () => {
    if (!formData.discordId || deleteConfirmText !== "DELETE") return
    setDeletingAccount(true)
    setDeleteError(null)
    try {
      const headers: Record<string, string> = { "Content-Type": "application/json" }
      if (authToken) {
        headers.Authorization = `Bearer ${authToken}`
      }
      const response = await fetch("/api/account/delete", {
        method: "POST",
        headers,
        credentials: "include",
        body: JSON.stringify({ discordId: formData.discordId, confirmation: deleteConfirmText }),
      })
      if (response.status === 409) {
        setDeleteError("You still have a running paid plan. Cancel it first (Billing tab), then delete your account.")
        return
      }
      if (!response.ok) {
        throw new Error("delete_failed")
      }
      try {
        ;["discord_token", "discord_user_id"].forEach((key) => window.localStorage.removeItem(key))
      } catch {
        // storage blocked: the cookies are already cleared by the server
      }
      window.location.assign("/")
    } catch (error) {
      logError("Failed to delete account", error)
      setDeleteError(`Your account could not be deleted. Please try again or write to ${PRIVACY_EMAIL}.`)
    } finally {
      setDeletingAccount(false)
    }
  }, [formData.discordId, deleteConfirmText, authToken])

  return {
    setDeleteOpen, setDeleteError, deleteOpen, deleteConfirmText, setDeleteConfirmText,
    deleteError, handleDeleteAccount, deletingAccount,
  }
}
