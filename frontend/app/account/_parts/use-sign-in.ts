/** Reads who is signed in and loads the rest. */
import { countServers } from "./count-servers"
import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useState, useEffect, useCallback, type Dispatch, type SetStateAction } from "react"
import { logError } from "@/lib/utils/error-handling"
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"

export const useSignIn = ({
  appRouter, setIsAuthorized, setAuthToken, setCurrentSessionId, setFormData, setProfileMeta,
  fetchContactInfo, fetchPreferences, fetchNotifications, fetchPrivacy, fetchSecurity,
  fetchSubscriptions, fetchProfileSettings,
}: {
  appRouter: AppRouterInstance
  setIsAuthorized: Dispatch<SetStateAction<boolean>>
  setAuthToken: Dispatch<SetStateAction<string | null>>
  setCurrentSessionId: Dispatch<SetStateAction<string | null>>
  setFormData: Dispatch<SetStateAction<{ email: string; username: string; phone: string; discordId: string; }>>
  setProfileMeta: Dispatch<SetStateAction<{ username: string; displayName: string; avatarUrl: string | null; }>>
  fetchContactInfo: (discordId: string) => Promise<void>
  fetchPreferences: (discordId: string) => Promise<void>
  fetchNotifications: (discordId: string) => Promise<void>
  fetchPrivacy: (discordId: string) => Promise<void>
  fetchSecurity: (discordId: string) => Promise<void>
  fetchSubscriptions: (discordId: string) => Promise<void>
  fetchProfileSettings: (discordId: string) => Promise<void>
}) => {
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState<string | null>(null)
  const [userRole, setUserRole] = useState<string>("member")
  const [guildMetrics, setGuildMetrics] = useState({
    membershipCount: 0,
    adminGuildCount: 0,
    botGuildCount: 0,
  })

  const ensureTwoFactor = useCallback(
    (sessionData: { id: string; requiresTwoFactor?: boolean; username?: string }) => {
      // The server decides: requiresTwoFactor is true while this session's challenge is open.
      if (!sessionData.requiresTwoFactor) {
        return true
      }
      appRouter.push(`/two-factor?context=login&username=${encodeURIComponent(sessionData.username || "VectoBeat")}`)
      return false
    },
    [appRouter],
  )

  useEffect(() => {
    let cancelled = false

    const checkAuth = async () => {
      try {
        // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
        const { userId: userIdFromUrl } = adoptLoginFromUrl()

        const storedToken = localStorage.getItem("discord_token") || undefined
        const storedUserId = localStorage.getItem("discord_user_id") || undefined
        const token = storedToken
        const userId = userIdFromUrl || storedUserId

        const response = await fetch("/api/verify-session", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: "include",
        })

        if (!response.ok) {
          throw new Error("Session verification request failed")
        }

        const sessionData = await response.json()

        if (!ensureTwoFactor(sessionData) || cancelled) {
          return
        }

        if (!sessionData?.authenticated) {
          throw new Error("unauthenticated")
        }

        const resolvedUserId = sessionData.id || userId || ""
        if (!resolvedUserId) {
          throw new Error("Missing user identifier")
        }

        setIsAuthorized(true)
        setUserRole(sessionData.role || "member")
        setAuthError(null)
        if (token) {
          localStorage.setItem("discord_token", token)
        }
        localStorage.setItem("discord_user_id", resolvedUserId)
        setAuthToken(token ?? null)
        setCurrentSessionId(sessionData.currentSessionId ?? null)
        setFormData({
          email: sessionData.email ?? "",
          username: sessionData.username ?? "",
          phone: sessionData.phone ?? "",
          discordId: resolvedUserId,
        })
        setProfileMeta({
          username: sessionData.username ?? "",
          displayName: sessionData.displayName || sessionData.username || "",
          avatarUrl: sessionData.avatarUrl || null,
        })
        setGuildMetrics(countServers(sessionData))

        void fetchContactInfo(resolvedUserId)
        void fetchPreferences(resolvedUserId)
        void fetchNotifications(resolvedUserId)
        void fetchPrivacy(resolvedUserId)
        void fetchSecurity(resolvedUserId)
        void fetchSubscriptions(resolvedUserId)
        void fetchProfileSettings(resolvedUserId)
      } catch (error) {
        logError("Auth check failed", error)
        localStorage.removeItem("discord_token")
        localStorage.removeItem("discord_user_id")
        if (!cancelled) {
          setIsAuthorized(false)
          setAuthError("Please sign in with Discord again to load your account.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void checkAuth()

    return () => {
      cancelled = true
    }
  }, [
    ensureTwoFactor,
    fetchContactInfo,
    fetchPreferences,
    fetchNotifications,
    fetchPrivacy,
    fetchSecurity,
    fetchSubscriptions,
    fetchProfileSettings,
  ])

  return { loading, authError, userRole, guildMetrics }
}
