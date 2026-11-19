"use client"

import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useEffect } from "react"
import { BLOG_SESSION_EVENT } from "@/lib/blog-session"

interface BlogSessionBootstrapProps {
  initialToken?: string | null
  initialDiscordId?: string | null
}

export function BlogSessionBootstrap({ initialToken = null, initialDiscordId = null }: BlogSessionBootstrapProps) {
  useEffect(() => {
    if (typeof window === "undefined") return

    const dispatchSession = (token: string, discordId: string) => {
      window.dispatchEvent(
        new CustomEvent<{ token: string; discordId: string }>(BLOG_SESSION_EVENT, {
          detail: { token, discordId },
        }),
      )
    }

    const persistSession = (token: string, discordId: string) => {
      const storedToken = localStorage.getItem("discord_token")
      const storedDiscordId = localStorage.getItem("discord_user_id")
      if (storedToken === token && storedDiscordId === discordId) {
        return
      }
      localStorage.setItem("discord_token", token)
      localStorage.setItem("discord_user_id", discordId)
      dispatchSession(token, discordId)
    }

    // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
    const { userId: discordIdFromUrl } = adoptLoginFromUrl()
    if (discordIdFromUrl) {
      dispatchSession("", discordIdFromUrl)
      return
    }

    if (initialToken && initialDiscordId) {
      persistSession(initialToken, initialDiscordId)
    }
  }, [initialDiscordId, initialToken])

  return null
}

export { BLOG_SESSION_EVENT } from "@/lib/blog-session"
