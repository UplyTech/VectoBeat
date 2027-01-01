/** Who asks, with plan and prepared answers. */
import { useCallback, useEffect, useState } from "react"
import { buildDiscordLoginUrl } from "@/lib/config"
import { apiClient } from "@/lib/api-client"
import { getAuthToken } from "./files"
import { highestTier } from "./words"

export const useSupportAccount = () => {
  const [hydrated, setHydrated] = useState(false)
  const [sessionChecked, setSessionChecked] = useState(false)
  const [sessionError, setSessionError] = useState<string | null>(null)
  const [loginUrl, setLoginUrl] = useState<string | null>(null)
  const [sessionInfo, setSessionInfo] = useState<{ name: string; email: string | null; discordId: string } | null>(null)
  const [highestSubscription, setHighestSubscription] = useState("free")
  const [toolkitMacros, setToolkitMacros] = useState<Array<{ id: string; label: string; body: string }>>([])
  const [toolkitStage, setToolkitStage] = useState<"alpha" | "beta" | null>(null)
  const [toolkitBadges, setToolkitBadges] = useState<Array<{ id: string; label: string; description?: string }>>([])
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [ticketEmail, setTicketEmail] = useState("")
  useEffect(() => setHydrated(true), [])
  const fetchToolkit = useCallback(
    async (discordId: string) => {
      try {
        const payload = await apiClient<any>(`/api/moderator/toolkit?discordId=${discordId}`, { credentials: "include" })
        setToolkitMacros(Array.isArray(payload?.macros) ? payload.macros : [])
        setToolkitStage(payload?.stage === "alpha" ? "alpha" : payload?.stage === "beta" ? "beta" : null)
        setToolkitBadges(Array.isArray(payload?.badges) ? payload.badges : [])
      } catch (error) {
        console.error("[VectoBeat] Moderator toolkit fetch failed:", error)
      }
    },
    [],
  )

  useEffect(() => {
    if (typeof window === "undefined") return
    setLoginUrl(buildDiscordLoginUrl(window.location.href))

    let cancelled = false
    const controller = new AbortController()
    const token = getAuthToken()
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}

    const verify = async () => {
      try {
        const data = await apiClient<any>("/api/verify-session", {
          headers,
          credentials: "include",
          cache: "no-store",
          signal: controller.signal,
        })
        if (data?.authenticated && !cancelled) {
          const resolvedName = data.displayName || data.username || "Community Member"
          const resolvedEmail = data.email || ""
          const tiers = Array.isArray(data.tiers) ? data.tiers : []
          const bestTier = tiers.length ? highestTier(tiers) : "free"
          setHighestSubscription(bestTier)
          if (["pro", "enterprise"].includes(bestTier) && data.discordId) {
            void fetchToolkit(data.discordId)
          }
          setSessionInfo({ name: resolvedName, email: data.email ?? null, discordId: data.discordId || data.id })
          setName(resolvedName)
          setEmail(resolvedEmail)
          setTicketEmail(resolvedEmail)
          setSessionError(data.email ? null : "Add a contact email so we can reach you about your ticket.")
        } else if (!cancelled) {
          setSessionInfo(null)
          setSessionError(null)
        }
      } catch (err) {
        if (!cancelled) {
          console.error("[VectoBeat] Support desk session error:", err)
          setSessionInfo(null)
          setSessionError(null)
        }
      } finally {
        if (!cancelled) {
          setSessionChecked(true)
        }
      }
    }

    verify()

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [fetchToolkit])

  return {
    sessionInfo, setHighestSubscription, ticketEmail, email, name, setTicketEmail,
    toolkitMacros, highestSubscription, hydrated, sessionChecked, loginUrl,
    sessionError, setEmail, toolkitStage, toolkitBadges,
  }
}
