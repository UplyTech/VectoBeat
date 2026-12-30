"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { SiLastdotfm, SiMusicbrainz } from "react-icons/si"
import { Block } from "@/components/panel/ui"
import { codeOf } from "@/components/panel/use-music"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import type { PersonConnection } from "@/lib/connections/store"
import { useText } from "@/lib/ui-language"

const PATH = "/api/account/connections"
type Answer = { connections: PersonConnection[]; lastfmReady: boolean }

/** Last.fm and ListenBrainz: what somebody hears with the bot goes into the own history there. */
export function MusicServices() {
  const text = useText()
  const ask = usePanelRequest()
  const [state, setState] = useState<Answer | null>(null)
  const [note, setNote] = useState<{ message: string; failed?: boolean } | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const words = useCallback(
    (code: string) =>
      code === "token_refused"
        ? text({ en: "ListenBrainz does not know this key. Copy it once more from your settings there.", de: "Diesen Schlüssel kennt ListenBrainz nicht. Kopier ihn dort noch einmal aus deinen Einstellungen." })
        : text({ en: "That did not work. Please try again later.", de: "Das hat nicht geklappt. Bitte versuch es später noch einmal." }),
    [text],
  )
  const run = async (data?: Record<string, unknown>, done?: string) => {
    setBusy(true)
    try {
      setState(await ask<Answer>(PATH, data ? { method: "POST", data } : {}))
      setNote(done ? { message: done } : null)
      setToken(null)
    } catch (error) {
      setNote({ message: words(codeOf(error)), failed: true })
    }
    setBusy(false)
  }
  useEffect(() => {
    void run().then(() => {
      // Back from Last.fm: say how it went, once.
      const outcome = new URLSearchParams(window.location.search).get("connected")
      if (outcome === "lastfm") setNote({ message: text({ en: "Last.fm is connected.", de: "Last.fm ist verbunden." }) })
      else if (outcome === "failed" || outcome === "cancelled") setNote({ message: text({ en: "Last.fm was not connected.", de: "Last.fm wurde nicht verbunden." }), failed: true })
      if (outcome) window.history.replaceState(null, "", window.location.pathname + "?tab=linked")
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [])

  const row = (service: PersonConnection["service"], name: string, Icon: typeof SiLastdotfm, connect: React.ReactNode) => {
    const own = state?.connections.find((entry) => entry.service === service)
    return (
      <li className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/70 py-3.5 first:pt-0 last:border-0 last:pb-0">
        <Icon aria-hidden className="size-5 shrink-0 text-foreground/70" />
        <span className="min-w-0 flex-1 basis-48">
          <span className="block font-semibold">{name}</span>
          <span className={own?.broken ? "text-amber-300" : "text-foreground/65"}>
            {own?.broken ? text({ en: `${name} no longer accepts the connection. Please connect again.`, de: `${name} nimmt die Verbindung nicht mehr an. Bitte verbinde neu.` }) : own ? text({ en: `Connected as ${own.username}`, de: `Verbunden als ${own.username}` }) : text({ en: "Not connected", de: "Nicht verbunden" })}
          </span>
        </span>
        {(!own || own.broken) && connect}
        {own && (
          <button type="button" disabled={busy} onClick={() => void run({ service, remove: true }, text({ en: `${name} is disconnected and the key deleted.`, de: `${name} ist getrennt und der Schlüssel gelöscht.` }))} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400 disabled:opacity-50">
            {text({ en: "Disconnect", de: "Trennen" })}
          </button>
        )}
      </li>
    )
  }

  return (
    <Block title={text({ en: "Your listening history", de: "Dein Hörverlauf" })} note={text({ en: "Songs you have heard with the bot for at least half their length go to your account there. Nobody else on the server is reported.", de: "Lieder, die du mit dem Bot mindestens zur Hälfte gehört hast, kommen in dein Konto dort. Von anderen auf dem Server melden wir nichts." })}>
      {state && (
        <ul>
          {(state.lastfmReady || state.connections.some((entry) => entry.service === "lastfm")) && row("lastfm", "Last.fm", SiLastdotfm, <a href="/api/account/connections/lastfm" className="btn btn-sm btn-line">{text({ en: "Connect", de: "Verbinden" })}</a>)}
          {row("listenbrainz", "ListenBrainz", SiMusicbrainz, token === null && <button type="button" onClick={() => setToken("")} className="btn btn-sm btn-line">{text({ en: "Connect", de: "Verbinden" })}</button>)}
        </ul>
      )}
      {token !== null && (
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault()
            void run({ service: "listenbrainz", token }, text({ en: "ListenBrainz is connected.", de: "ListenBrainz ist verbunden." }))
          }}
          className="mt-4 grid items-end gap-3 md:grid-cols-[minmax(0,1fr)_auto]"
        >
          <label className="grid gap-1.5 font-medium">
            <span>
              {text({ en: "Your key from", de: "Dein Schlüssel von" })}{" "}
              <a href="https://listenbrainz.org/settings/" target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">listenbrainz.org/settings</a>
            </span>
            <input type="password" autoComplete="off" autoFocus value={token} maxLength={100} onChange={(event) => setToken(event.target.value)} className="field" />
          </label>
          <button type="submit" disabled={busy || !token.trim()} className="btn btn-flow disabled:opacity-60">{text({ en: "Connect", de: "Verbinden" })}</button>
        </form>
      )}
      <p role="status" className={note ? `mt-3 ${note.failed ? "text-amber-300" : "text-emerald-400"}` : "sr-only"}>{note?.message}</p>
    </Block>
  )
}
