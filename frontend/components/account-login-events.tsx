"use client"

import { useCallback, useEffect, useState } from "react"
import { Block } from "@/components/panel/ui"
import { T } from "@/components/site/t"
import { useLocale, useText } from "@/lib/ui-language"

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
  const text = useText()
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
    <Block title={text({ en: "Sign-ins of the last 90 days", de: "Anmeldungen der letzten 90 Tage" })}>
      <p className="mb-4 max-w-[70ch] text-[15px] text-foreground/65">
        {text({
          en: "We store the time, a shortened IP address, country and city, and the browser. Only you and our support can see this. Every look by the support is logged.",
          de: "Wir speichern Zeit, eine gekürzte IP-Adresse, Land und Stadt und den Browser. Sehen können das nur du und unser Support. Jeder Blick des Supports wird protokolliert.",
        })}
      </p>
      {error && <p role="alert" className="text-amber-300"><T>{error}</T></p>}
      {loading && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {!loading && !error && events.length === 0 && <p className="text-foreground/65">{text({ en: "None yet.", de: "Noch keine." })}</p>}
      <ul>
        {events.map((event) => (
          <li key={event.id} className="flex flex-col gap-x-6 border-b border-border/70 py-2.5 last:border-0 sm:flex-row sm:justify-between">
            <time dateTime={event.createdAt} className="shrink-0">{new Date(event.createdAt).toLocaleString(locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</time>
            <span className="min-w-0 break-words text-foreground/60 sm:text-right">{[event.location, event.ipAddress, event.userAgent].filter(Boolean).join(", ")}</span>
          </li>
        ))}
      </ul>
    </Block>
  )
}
