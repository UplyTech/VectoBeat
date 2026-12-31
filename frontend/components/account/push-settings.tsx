"use client"

import { useEffect, useState } from "react"
import { SettingRow, SettingsLoading } from "@/components/panel/feature-settings"
import { Block, Switch } from "@/components/panel/ui"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { apiClient } from "@/lib/api-client"
import type { PushDevice, PushKind, Wants } from "@/lib/push/devices"
import { useLocale, useText, useUiLanguage } from "@/lib/ui-language"

const PATH = "/api/account/push"
const NOTHING: Wants = { next: false, bot: false, support: false, evening: false }
type Answer = { devices: PushDevice[]; publicKey: string | null }
type Server = { id: string; name: string }
/** Why this browser cannot take messages. */
type Hurdle = "unsupported" | "home-screen" | "blocked" | null

const hurdleOf = (): Hurdle => {
  const iPhone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return iPhone ? "home-screen" : "unsupported"
  return Notification.permission === "denied" ? "blocked" : null
}
const sha256 = async (value: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))].map((byte) => byte.toString(16).padStart(2, "0")).join("")
const bytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0))

/** Messages on this device. The browser is only asked for permission once somebody switches one on. */
export function PushSettings({ deviceName }: { deviceName: string }) {
  const text = useText()
  const locale = useLocale()
  const language = useUiLanguage()
  const ask = usePanelRequest()
  const [state, setState] = useState<Answer | null>(null)
  const [servers, setServers] = useState<Server[]>([])
  const [own, setOwn] = useState<string | null>(null)
  const [hurdle, setHurdle] = useState<Hurdle>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ message: string; failed?: boolean } | null>(null)
  const here = state?.devices.find((device) => device.id === own) ?? null
  const wants = here?.wants ?? NOTHING
  const chosen = here?.guildIds ?? []

  useEffect(() => {
    setHurdle(hurdleOf())
    ask<Answer>(PATH).then(setState).catch(() => setNote({ message: text({ en: "That could not be loaded. Please reload the page.", de: "Das ließ sich nicht laden. Bitte lade die Seite neu." }), failed: true }))
    apiClient<{ guilds?: Array<Server & { hasBot?: boolean }> }>("/api/verify-session", { credentials: "include" })
      .then((session) => setServers((session.guilds ?? []).filter((guild) => guild.hasBot).map(({ id, name }) => ({ id: String(id), name }))))
      .catch(() => undefined)
    void navigator.serviceWorker?.getRegistration("/").then(async (registration) => {
      const subscription = await registration?.pushManager?.getSubscription()
      if (subscription) setOwn(await sha256(subscription.endpoint))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [])

  const subscribe = async (publicKey: string) => {
    if ((await Notification.requestPermission()) !== "granted") {
      setHurdle(hurdleOf())
      return null
    }
    await navigator.serviceWorker.register("/sw.js", { scope: "/" })
    const { pushManager } = await navigator.serviceWorker.ready
    return (await pushManager.getSubscription()) ?? pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey) })
  }

  const save = async (nextWants: Wants, guildIds: string[]) => {
    if (!state?.publicKey) return
    setBusy(true)
    setNote(null)
    try {
      const subscription = await subscribe(state.publicKey)
      if (subscription) {
        setState(await ask<Answer>(PATH, { method: "POST", data: { subscription: subscription.toJSON(), wants: nextWants, guildIds, label: deviceName, language } }))
        setOwn(await sha256(subscription.endpoint))
        // Nothing wanted any more: the browser forgets us as well.
        if (!Object.values(nextWants).some(Boolean)) {
          await subscription.unsubscribe()
          await (await navigator.serviceWorker.getRegistration("/"))?.unregister()
        }
      }
    } catch {
      setNote({ message: text({ en: "That was not saved. Please try again.", de: "Das wurde nicht gespeichert. Bitte versuch es noch einmal." }), failed: true })
    }
    setBusy(false)
  }
  const post = async (data: Record<string, unknown>, done: string) => {
    setBusy(true)
    try {
      setState(await ask<Answer>(PATH, { method: "POST", data }))
      setNote({ message: done })
    } catch {
      setNote({ message: text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }), failed: true })
    }
    setBusy(false)
  }
  const toggle = (kind: PushKind, on: boolean) => {
    // Without a choice an evening means every server.
    const guildIds = kind === "evening" && on && !chosen.length ? servers.map((server) => server.id) : chosen
    void save({ ...wants, [kind]: on }, guildIds)
  }

  const kinds: Array<{ id: PushKind; name: string; hint: string }> = [
    { id: "next", name: text({ en: "My song is next", de: "Mein Lied ist als Nächstes dran" }), hint: text({ en: "When the song before the one you asked for begins.", de: "Wenn das Lied vor deinem Wunsch anfängt." }) },
    { id: "evening", name: text({ en: "An evening begins", de: "Ein Abend beginnt" }), hint: text({ en: "When the bot starts something from the schedule.", de: "Wenn der Bot etwas aus dem Zeitplan startet." }) },
    { id: "bot", name: text({ en: "Bot offline and back", de: "Bot offline und wieder da" }), hint: text({ en: "Only if it is away for longer than three minutes.", de: "Nur wenn er länger als drei Minuten weg ist." }) },
    { id: "support", name: text({ en: "Answer from support", de: "Antwort vom Support" }), hint: text({ en: "The text itself is not in the message.", de: "Der Text selbst steht nicht in der Mitteilung." }) },
  ]
  const why: Record<Exclude<Hurdle, null>, string> = {
    unsupported: text({ en: "This browser cannot show messages. Try it with another one or on your phone.", de: "Dieser Browser kann keine Mitteilungen anzeigen. Versuch es mit einem anderen oder auf dem Handy." }),
    "home-screen": text({ en: "On an iPhone this works from the home screen: tap Share, then “Add to Home Screen”, and open VectoBeat from there.", de: "Auf dem iPhone geht das vom Startbildschirm: Tippe auf Teilen, dann „Zum Home-Bildschirm“, und öffne VectoBeat von dort." }),
    blocked: text({ en: "You have blocked messages from this page. You can allow them again in the settings of your browser.", de: "Du hast Mitteilungen dieser Seite blockiert. In den Einstellungen deines Browsers kannst du sie wieder erlauben." }),
  }

  if (!state) return note ? <p role="alert" className="text-amber-300">{note.message}</p> : <SettingsLoading />
  // Nobody has set up the keys on this installation, so there is nothing to offer.
  if (!state.publicKey) return null
  const others = state.devices.filter((device) => device.id !== own)
  return (
    <Block title={text({ en: "Messages on this device", de: "Mitteilungen auf diesem Gerät" })} note={text({ en: "They also arrive while the page is closed.", de: "Sie kommen auch an, wenn die Seite zu ist." })}>
      {hurdle && <p className="mb-4 max-w-[62ch] text-foreground/80">{why[hurdle]}</p>}
      {kinds.map((kind) => (
        <SettingRow key={kind.id} id={`push-${kind.id}`} label={kind.name} description={kind.hint}>
          <Switch id={`push-${kind.id}`} describedBy={`push-${kind.id}-hint`} checked={wants[kind.id]} disabled={busy || Boolean(hurdle)} onChange={(on) => toggle(kind.id, on)} label={kind.name} />
        </SettingRow>
      ))}
      {wants.evening && servers.length > 1 && (
        <fieldset disabled={busy} className="mt-4">
          <legend className="font-semibold">{text({ en: "Evenings on these servers", de: "Abende auf diesen Servern" })}</legend>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            {servers.map((server) => (
              <label key={server.id} className="flex min-h-11 items-center gap-2.5 sm:min-h-9">
                <input type="checkbox" checked={chosen.includes(server.id)} onChange={(event) => void save(wants, event.target.checked ? [...chosen, server.id] : chosen.filter((id: string) => id !== server.id))} className="size-4 accent-[var(--primary)]" />
                {server.name}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {here && (
        <button type="button" disabled={busy} onClick={() => void post({ test: here.id }, text({ en: "Sent. It should arrive in a moment.", de: "Geschickt. Sie sollte gleich da sein." }))} className="btn btn-sm btn-line mt-4 disabled:opacity-50">
          {text({ en: "Send me a test", de: "Schick mir eine zum Testen" })}
        </button>
      )}
      <p role="status" className={note ? `mt-3 ${note.failed ? "text-amber-300" : "text-emerald-400"}` : "sr-only"}>{note?.message}</p>
      {others.length > 0 && (
        <div className="mt-6 border-t border-border/70 pt-4">
          <h3 className="font-sans font-semibold tracking-normal">{text({ en: "Your other devices", de: "Deine anderen Geräte" })}</h3>
          <ul>
            {others.map((device) => (
              <li key={device.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 py-2">
                <span>
                  {device.label || text({ en: "Unknown device", de: "Unbekanntes Gerät" })} <span className="text-foreground/60">{text({ en: "since", de: "seit" })} {new Date(device.since).toLocaleDateString(locale, { dateStyle: "medium" })}</span>
                </span>
                <button type="button" disabled={busy} onClick={() => void post({ remove: device.id }, text({ en: "No more messages there.", de: "Dort kommt nichts mehr an." }))} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400 disabled:opacity-50">{text({ en: "Remove", de: "Entfernen" })}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Block>
  )
}
