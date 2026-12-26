"use client"

import { useEffect, useState } from "react"
import { Users, UserCheck, ExternalLink } from "lucide-react"
import { DISCORD_SERVER_URL } from "@/lib/config"

interface DiscordWidgetState {
  name: string
  inviteUrl: string
  onlineMembers: number
  totalMembers: number
}

export default function DiscordWidget() {
  const [widget, setWidget] = useState<DiscordWidgetState | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let isMounted = true

    // Issue #55: our server fetches the counts from Discord, so the browser
    // never contacts discord.com before any consent.
    const fetchDiscordWidget = async () => {
      try {
        const res = await fetch("/api/discord/widget")
        if (!res.ok) throw new Error("Failed to fetch widget")
        const data = (await res.json()) as DiscordWidgetState
        if (!isMounted) return
        setWidget(data)
      } catch {
        if (isMounted) setWidget(null)
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    fetchDiscordWidget()
    const interval = setInterval(fetchDiscordWidget, 60000)
    return () => {
      isMounted = false
      clearInterval(interval)
    }
  }, [])

  if (loading) {
    return (
      <div className="rounded-lg border border-border/50 bg-card/30 p-6 animate-pulse">
        <div className="h-6 w-32 bg-primary/20 rounded mb-4" />
        <div className="space-y-2">
          <div className="h-4 w-24 bg-primary/20 rounded" />
          <div className="h-4 w-28 bg-primary/20 rounded" />
        </div>
      </div>
    )
  }

  if (!widget) {
    return (
      <div className="rounded-lg border border-primary/30 bg-primary/5 p-6">
        <h3 className="text-lg font-semibold mb-2">VectoBeat on Discord</h3>
        <p className="text-sm text-foreground/70 mb-4">Questions, release news, and other server teams.</p>
        <a
          href={DISCORD_SERVER_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
        >
          Join the server
        </a>
      </div>
    )
  }

  return (
    <a
      href={widget.inviteUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="rounded-lg border border-primary/30 bg-primary/5 block p-6 hover:border-primary/50 hover:bg-card/50 transition-all duration-300 group cursor-pointer transform hover:scale-105"
    >
      <div className="flex items-start justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-primary mb-1 group-hover:text-primary/80 transition-colors">
            {widget.name}
          </h3>
          <p className="text-sm text-foreground/60">Join our Discord community.</p>
        </div>
        <ExternalLink className="w-5 h-5 text-primary/60 group-hover:text-primary transition-colors" />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
          <div className="flex items-center gap-2 mb-1">
            <UserCheck className="w-4 h-4 text-primary" />
            <span className="text-xs text-foreground/60">Online now</span>
          </div>
          <div className="text-2xl font-bold text-primary">{widget.onlineMembers.toLocaleString()}</div>
        </div>

        <div className="p-3 rounded-lg bg-primary/10 border border-primary/20">
          <div className="flex items-center gap-2 mb-1">
            <Users className="w-4 h-4 text-primary" />
            <span className="text-xs text-foreground/60">Total members</span>
          </div>
          <div className="text-2xl font-bold text-primary">{widget.totalMembers.toLocaleString()}</div>
        </div>
      </div>

      <div className="mt-4 pt-4 border-t border-primary/20 text-center">
        <span className="inline-flex items-center gap-2 text-sm text-primary font-semibold group-hover:gap-3 transition-all">
          Join server
          <ExternalLink className="w-4 h-4" />
        </span>
      </div>
    </a>
  )
}
