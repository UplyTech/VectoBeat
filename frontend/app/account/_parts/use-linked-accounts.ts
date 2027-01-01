/** Accounts of other services. */
import { useState, useEffect, useCallback } from "react"
import { logError } from "@/lib/utils/error-handling"
import { DEFAULT_LINKED_PROVIDER, LINKED_ACCOUNT_PROVIDERS } from "./providers"

export const useLinkedAccounts = ({ formData }: { formData: { email: string; username: string; phone: string; discordId: string; } }) => {
  const [linkedAccounts, setLinkedAccounts] = useState<
    Array<{ id: string; provider: string; handle: string; createdAt: string }>
  >([])
  const [linkedAccountsLoading, setLinkedAccountsLoading] = useState(true)
  const [linkedAccountsError, setLinkedAccountsError] = useState<string | null>(null)
  const [linkedAccountForm, setLinkedAccountForm] = useState({
    provider: DEFAULT_LINKED_PROVIDER,
    handle: "",
  })
  const [linkedAccountSaving, setLinkedAccountSaving] = useState(false)
  const activeLinkedProvider =
    LINKED_ACCOUNT_PROVIDERS.find((provider) => provider.value === linkedAccountForm.provider) ??
    LINKED_ACCOUNT_PROVIDERS[0]

  const fetchLinkedAccounts = useCallback(async (discordId: string) => {
    setLinkedAccountsLoading(true)
    setLinkedAccountsError(null)
    try {
      const response = await fetch(`/api/account/linked-accounts?discordId=${discordId}`, {
        cache: "no-store",
      })
      if (!response.ok) {
        throw new Error("Failed to load linked accounts")
      }
      const data = await response.json()
      setLinkedAccounts(Array.isArray(data.accounts) ? data.accounts : [])
    } catch (error) {
      logError("Failed to load linked accounts", error)
      setLinkedAccountsError("Unable to load linked accounts")
    } finally {
      setLinkedAccountsLoading(false)
    }
  }, [])

  const handleAddLinkedAccount = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      if (!formData.discordId || !linkedAccountForm.handle.trim()) {
        return
      }
      setLinkedAccountSaving(true)
      setLinkedAccountsError(null)
      try {
        const providerConfig =
          LINKED_ACCOUNT_PROVIDERS.find((provider) => provider.value === linkedAccountForm.provider) ??
          LINKED_ACCOUNT_PROVIDERS[0]
        let normalizedHandle = linkedAccountForm.handle.trim()
        if (providerConfig?.urlBased && normalizedHandle && !/^https?:\/\//i.test(normalizedHandle)) {
          normalizedHandle = `https://${normalizedHandle}`
        }
        const response = await fetch("/api/account/linked-accounts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            discordId: formData.discordId,
            provider: linkedAccountForm.provider,
            handle: normalizedHandle,
            metadata: {
              urlBased: providerConfig?.urlBased ?? false,
              label: providerConfig?.label,
            },
          }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => null)
          throw new Error(payload?.error || "Failed to add linked account")
        }
        const data = await response.json()
        setLinkedAccounts(Array.isArray(data.accounts) ? data.accounts : [])
        setLinkedAccountForm((prev) => ({ ...prev, handle: "" }))
      } catch (error) {
        logError("Failed to add linked account", error)
        setLinkedAccountsError(error instanceof Error ? error.message : "Unable to add linked account")
      } finally {
        setLinkedAccountSaving(false)
      }
    },
    [formData.discordId, linkedAccountForm.handle, linkedAccountForm.provider],
  )

  const handleRemoveLinkedAccount = useCallback(
    async (accountId: string) => {
      if (!formData.discordId) return
      setLinkedAccountSaving(true)
      setLinkedAccountsError(null)
      try {
        const response = await fetch("/api/account/linked-accounts", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId: formData.discordId, accountId }),
        })
        if (!response.ok) {
          const payload = await response.json().catch(() => null)
          throw new Error(payload?.error || "Failed to remove linked account")
        }
        const data = await response.json()
        setLinkedAccounts(Array.isArray(data.accounts) ? data.accounts : [])
      } catch (error) {
        logError("Failed to remove linked account", error)
        setLinkedAccountsError(error instanceof Error ? error.message : "Unable to remove linked account")
      } finally {
        setLinkedAccountSaving(false)
      }
    },
    [formData.discordId],
  )

  useEffect(() => {
    if (!formData.discordId) return
    fetchLinkedAccounts(formData.discordId)
  }, [fetchLinkedAccounts, formData.discordId])

  return {
    linkedAccountsError, linkedAccountsLoading, linkedAccounts, handleRemoveLinkedAccount,
    handleAddLinkedAccount, linkedAccountForm, setLinkedAccountForm, activeLinkedProvider,
    linkedAccountSaving,
  }
}
