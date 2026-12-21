"use client"

import { useCallback, useEffect, useState } from "react"

type LoginEvent = {
  id: string
  createdAt: string
  ipAddress: string | null
  location: string | null
  userAgent: string | null
}

/**
 * Own sign-in history on the account security tab (M9). Shows what is
 * stored: time, shortened IP, country/city and browser. Rows are deleted
 * after 90 days.
 */
export function AccountLoginEvents({ discordId, authToken }: { discordId: string; authToken: string | null }) {
  const [events, setEvents] = useState<LoginEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!discordId) return
    setLoading(true)
    setError(null)
    try {
      const response = await fetch(`/api/account/security/login-events?discordId=${encodeURIComponent(discordId)}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        cache: "no-store",
        credentials: "include",
      })
      if (!response.ok) throw new Error("request failed")
      const data = await response.json()
      setEvents(Array.isArray(data.events) ? data.events : [])
    } catch {
      setError("Could not load your sign-in history.")
    } finally {
      setLoading(false)
    }
  }, [discordId, authToken])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="p-4 bg-background rounded-lg space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-semibold">Sign-in history</p>
          <p className="text-sm text-foreground/70">
            Your sign-ins from the last 90 days. We store the time, a shortened IP address, country and city, and the
            browser. Only you and the UplyTech support team can see this; every support access is logged.
          </p>
        </div>
        <button
          onClick={() => void load()}
          className="px-4 py-2 border border-border/50 rounded-lg hover:bg-card/50 transition-colors text-sm"
        >
          Refresh
        </button>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
      {loading ? (
        <p className="text-sm text-foreground/60">Loading sign-ins...</p>
      ) : events.length ? (
        <ul className="divide-y divide-border/40 text-sm">
          {events.map((event) => (
            <li key={event.id} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
              <span>{new Date(event.createdAt).toLocaleString()}</span>
              <span className="text-foreground/60">
                {[event.userAgent, event.location, event.ipAddress].filter(Boolean).join(" • ") || "No details stored"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-foreground/60">No sign-ins recorded yet.</p>
      )}
    </div>
  )
}
