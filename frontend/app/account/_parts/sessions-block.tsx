"use client"

/** Devices that are signed in. */
import { useLocale, useText } from "@/lib/ui-language"
import { Block } from "@/components/panel/ui"
import { T } from "@/components/site/t"
import { Monitor, Smartphone } from "lucide-react"
import type { ActiveSessionState } from "./types"
import { deviceName } from "./words"

export const SessionsBlock = ({ sessionsError, sessionsLoading, sessions, currentSessionId, handleSessionRevoke }: {
  sessionsError: string | null
  sessionsLoading: boolean
  sessions: ActiveSessionState[]
  currentSessionId: string | null
  handleSessionRevoke: (sessionId: string) => Promise<void>
}) => {
  const text = useText()
  const locale = useLocale()

  return (
    <Block title={text({ en: "Where you are signed in", de: "Wo du angemeldet bist" })}>
      {sessionsError && <p role="alert" className="mb-3 text-amber-300"><T>{sessionsError}</T></p>}
      {sessionsLoading && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {!sessionsLoading && sessions.length === 0 && <p className="text-foreground/65">{text({ en: "Only here.", de: "Nur hier." })}</p>}
      <ul>
        {sessions.map((session) => {
          const here = session.id === currentSessionId
          const phone = /Mobi|Android|iPhone/.test(session.userAgent ?? "")
          return (
            <li key={session.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-border/70 py-3.5 first:pt-0 last:border-0 last:pb-0">
              {phone ? <Smartphone aria-hidden size={22} className="shrink-0 text-foreground/60" /> : <Monitor aria-hidden size={22} className="shrink-0 text-foreground/60" />}
              <div className="min-w-0 flex-1 basis-56">
                <p className="font-semibold">
                  {deviceName(session.userAgent) || text({ en: "Unknown device", de: "Unbekanntes Gerät" })}
                  {here && <span className="ml-3 font-medium text-primary">{text({ en: "This device", de: "Dieses Gerät" })}</span>}
                </p>
                <p className="text-base text-foreground/60">
                  {[session.location, text({ en: "last active ", de: "zuletzt aktiv " }) + new Date(session.lastActive).toLocaleString(locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })].filter(Boolean).join(", ")}
                </p>
              </div>
              <button type="button" onClick={() => void handleSessionRevoke(session.id)} className="btn btn-sm btn-line">{here ? text({ en: "Sign out", de: "Abmelden" }) : text({ en: "Sign out there", de: "Dort abmelden" })}</button>
            </li>
          )
        })}
      </ul>
    </Block>
  )
}
