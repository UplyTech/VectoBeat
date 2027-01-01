/** Devices that are signed in. */
import { useState, useEffect, useCallback, type Dispatch, type SetStateAction } from "react"
import { logError } from "@/lib/utils/error-handling"
import type { AppRouterInstance } from "next/dist/shared/lib/app-router-context.shared-runtime"
import type { ActiveSessionState } from "./types"

export const useSessions = ({ formData, authToken, setAuthToken, appRouter }: {
  formData: { email: string; username: string; phone: string; discordId: string; }
  authToken: string | null
  setAuthToken: Dispatch<SetStateAction<string | null>>
  appRouter: AppRouterInstance
}) => {
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null)
  const [sessions, setSessions] = useState<ActiveSessionState[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [sessionsError, setSessionsError] = useState<string | null>(null)

  const fetchSessions = useCallback(async (discordId: string, token?: string | null) => {
    setSessionsLoading(true)
    setSessionsError(null)
    try {
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
      const response = await fetch(`/api/account/security/sessions?discordId=${discordId}`, {
        headers,
        cache: "no-store",
        credentials: "include",
      })
      if (!response.ok) {
        throw new Error("Failed to load sessions")
      }
      const data = await response.json()
      const fetched: ActiveSessionState[] = Array.isArray(data.sessions)
        ? data.sessions.map((session: ActiveSessionState & { id: string }) => ({
            ...session,
            id: session.id,
          }))
        : []
      setSessions(fetched)
      setCurrentSessionId((prev) => {
        if (prev && fetched.some((session) => session.id === prev)) {
          return prev
        }
        return fetched[0]?.id ?? prev
      })
    } catch (error) {
      logError("Failed to load sessions", error)
      setSessionsError("Unable to load active sessions")
    } finally {
      setSessionsLoading(false)
    }
  }, [])
  const [isAuthorized, setIsAuthorized] = useState(false)

  useEffect(() => {
    if (formData.discordId) {
      fetchSessions(formData.discordId, authToken)
    }
  }, [formData.discordId, authToken, fetchSessions])

  const handleLogout = useCallback(() => {
    localStorage.removeItem("discord_token")
    localStorage.removeItem("discord_user_id")
    setAuthToken(null)
    setIsAuthorized(false)
    appRouter.push("/")
  }, [appRouter])

  const handleSessionRevoke = useCallback(
    async (sessionId: string) => {
      if (!formData.discordId) {
        setSessionsError("Missing session context.")
        return
      }
      setSessionsError(null)
      try {
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        }
        if (authToken) {
          headers.Authorization = `Bearer ${authToken}`
        }
        const response = await fetch("/api/account/security/sessions", {
          method: "DELETE",
          headers,
          credentials: "include",
          body: JSON.stringify({ discordId: formData.discordId, sessionId }),
        })
        if (!response.ok) {
          const payload = await response.json()
          throw new Error(payload.error || "Failed to revoke session")
        }
        if (sessionId === currentSessionId) {
          handleLogout()
          return
        }
        fetchSessions(formData.discordId, authToken)
      } catch (error) {
        logError("Failed to revoke session", error)
        setSessionsError(error instanceof Error ? error.message : "Unable to revoke session")
      }
    },
    [formData.discordId, authToken, currentSessionId, handleLogout, fetchSessions],
  )

  return {
    setIsAuthorized, setCurrentSessionId, isAuthorized, handleLogout, sessionsError,
    sessionsLoading, sessions, currentSessionId, handleSessionRevoke,
  }
}
