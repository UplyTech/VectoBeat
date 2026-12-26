"use client"

import { useCallback, useEffect, useState } from "react"
import { T } from "@/components/site/t"
import { useLocale } from "@/lib/ui-language"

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
  const locale = useLocale()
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="max-w-[60ch]">
          <p className="font-semibold"><T>Sign-in history</T></p>
          <p className="text-sm text-foreground/70">
            <T>Your sign-ins from the last 90 days. We store the time, a shortened IP address, country and city, and the browser. Only you and the UplyTech support can see this; every support access is logged.</T>
          </p>
        </div>
        <button type="button" onClick={() => void load()} className="btn btn-sm btn-line">
          <T>Refresh</T>
        </button>
      </div>
      {error && <p role="alert" className="text-sm text-destructive"><T>{error}</T></p>}
      {loading ? (
        <p className="text-sm text-foreground/60"><T>Loading sign-ins...</T></p>
      ) : events.length ? (
        <ul className="divide-y divide-border/40 text-sm">
          {events.map((event) => (
            <li key={event.id} className="py-2 flex flex-col sm:flex-row sm:justify-between gap-1">
              <span>{new Date(event.createdAt).toLocaleString(locale)}</span>
              <span className="text-foreground/60">
                {[event.userAgent, event.location, event.ipAddress].filter(Boolean).join(" • ") || <T>No details stored</T>}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-foreground/60"><T>No sign-ins recorded yet.</T></p>
      )}
    </div>
  )
}
