"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { apiClient } from "@/lib/api-client"
import { adoptLoginFromUrl } from "@/lib/login-handoff"

type Session = { id: string; name: string }

/** Who is signed in: "loading", null (nobody), or the person. An open second step comes first. */
export function useSession(): Session | null | "loading" {
  const router = useRouter()
  const [session, setSession] = useState<Session | null | "loading">("loading")
  useEffect(() => {
    let stale = false
    adoptLoginFromUrl()
    let token: string | null = null
    try {
      token = localStorage.getItem("discord_token")
    } catch {
      // Storage blocked: the cookie is enough.
    }
    apiClient<any>("/api/verify-session", { credentials: "include", headers: token ? { Authorization: `Bearer ${token}` } : undefined })
      .then((answer) => {
        if (stale) return
        if (answer?.requiresTwoFactor) {
          router.push(`/two-factor?context=login&username=${encodeURIComponent(answer.username || "VectoBeat")}&user_id=${answer.id}`)
          return
        }
        if (!answer?.authenticated || !answer.id) return setSession(null)
        try {
          localStorage.setItem("discord_user_id", String(answer.id))
        } catch {
          // Without storage the requests carry no name; the person sees the sign-in again.
        }
        setSession({ id: String(answer.id), name: String(answer.displayName || answer.username || "") })
      })
      .catch(() => !stale && setSession(null))
    return () => {
      stale = true
    }
  }, [router])
  return session
}
