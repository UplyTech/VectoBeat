"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { SiHomeassistant, SiElgato, SiObsstudio, SiTwitch } from "react-icons/si"
import { CopyLink } from "./copy-link"
import { SettingRow } from "./feature-settings"
import { Block, Switch, ViewHeader } from "./ui"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import { HOME_ASSISTANT, STREAM_DECK } from "@/lib/connections/examples"
import { useText } from "@/lib/ui-language"

const PATH = "/api/control-panel/connections"
type State = { twitchReady: boolean; twitch: { username: string | null; broken: boolean; on: boolean } | null; overlay: string | null }

/** Other programs and services around a server: Twitch, OBS, Home Assistant and Stream Deck. */
export function ConnectionsView({ guildId, api, onOpen }: { guildId: string; /** Whether the plan has the API. */ api: boolean; onOpen: (_view: string) => void }) {
  const text = useText()
  const ask = usePanelRequest()
  const { say, complain } = useUndo()
  const [state, setState] = useState<State | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => ask<State>(PATH, { data: { guildId } }).then(setState), [ask, guildId])
  useEffect(() => {
    load().catch(() => setFailed(true))
    const params = new URLSearchParams(window.location.search)
    const outcome = params.get("connected")
    if (!outcome) return
    if (outcome === "twitch") say(text({ en: "Twitch is connected.", de: "Twitch ist verbunden." }))
    else complain(text({ en: "Twitch was not connected.", de: "Twitch wurde nicht verbunden." }))
    params.delete("connected")
    window.history.replaceState(null, "", `${window.location.pathname}?${params}`)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [load])

  const step = async (name: string, done: string, more: Record<string, unknown> = {}) => {
    setBusy(true)
    try {
      setState(await ask<State>(PATH, { method: "POST", data: { guildId, step: name, ...more } }))
      say(done)
    } catch {
      complain(text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }))
    }
    setBusy(false)
  }
  const twitch = state?.twitch
  const heading = (Icon: typeof SiTwitch, name: string) => <span className="flex items-center gap-2.5"><Icon aria-hidden className="size-5" /> {name}</span>
  const overlay = state?.overlay ? `/overlay/${state.overlay}` : null

  return (
    <>
      <ViewHeader title={text({ en: "Connections", de: "Verbindungen" })} intro={text({ en: "Streams, your home and your keys know what is playing.", de: "Dein Stream, dein Zuhause und deine Tasten wissen, was läuft." })} />
      {failed && <p role="alert" className="mb-5 text-amber-300">{text({ en: "The connections could not be loaded. Please reload the page.", de: "Die Verbindungen ließen sich nicht laden. Bitte lade die Seite neu." })}</p>}
      <div className="space-y-5">
        {(state?.twitchReady || twitch) && (
          <Block title={heading(SiTwitch, "Twitch")} note={text({ en: "Every new song is written in your Twitch chat, from your own account.", de: "Jedes neue Lied steht in deinem Twitch-Chat, geschrieben von deinem eigenen Konto." })}>
            {!twitch || twitch.broken ? (
              <>
                {twitch?.broken && <p className="mb-3 text-amber-300">{text({ en: "Twitch no longer accepts the connection. Please connect again.", de: "Twitch nimmt die Verbindung nicht mehr an. Bitte verbinde neu." })}</p>}
                <a href={`${PATH}/twitch?guildId=${guildId}`} className="btn btn-flow">{text({ en: "Connect with Twitch", de: "Mit Twitch verbinden" })}</a>
              </>
            ) : (
              <SettingRow id="twitch-on" label={text({ en: `Write in the chat of ${twitch.username}`, de: `Im Chat von ${twitch.username} schreiben` })} description={text({ en: "VectoBeat may only write there, nothing else.", de: "VectoBeat darf dort nur schreiben, sonst nichts." })}>
                <Switch id="twitch-on" describedBy="twitch-on-hint" checked={twitch.on} disabled={busy} onChange={(on) => void step("twitch-switch", text({ en: "Saved.", de: "Gespeichert." }), { on })} label={text({ en: "Write in the chat", de: "Im Chat schreiben" })} />
              </SettingRow>
            )}
            {twitch && (
              <button type="button" disabled={busy} onClick={() => void step("twitch-remove", text({ en: "Twitch is disconnected and the key deleted.", de: "Twitch ist getrennt und der Schlüssel gelöscht." }))} className="btn btn-sm btn-line mt-4 hover:border-red-400 hover:text-red-400 disabled:opacity-50">
                {text({ en: "Disconnect", de: "Trennen" })}
              </button>
            )}
          </Block>
        )}

        <Block title={heading(SiObsstudio, text({ en: "Overlay for your stream", de: "Einblendung für deinen Stream" }))} note={text({ en: "Cover, title and artist on a transparent ground, for OBS and similar programs.", de: "Cover, Titel und Künstler auf durchsichtigem Grund, für OBS und ähnliche Programme." })}>
          {overlay ? (
            <>
              <iframe src={overlay} title={text({ en: "Preview of the overlay", de: "Vorschau der Einblendung" })} className="h-40 w-full rounded-lg bg-[#251049]" />
              <p className="mt-3 max-w-[62ch] text-foreground/75">{text({ en: "In OBS: Sources, plus, Browser. Paste the address, width 800, height 160. With ?side=right at the end it stands on the right, with ?cover=0 without the picture.", de: "In OBS: Quellen, Plus, Browser. Füge die Adresse ein, Breite 800, Höhe 160. Mit ?side=right am Ende steht sie rechts, mit ?cover=0 ohne Bild." })}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <CopyLink path={overlay} label={text({ en: "Copy address", de: "Adresse kopieren" })} className="btn btn-flow" />
                <button type="button" disabled={busy} onClick={() => void step("overlay-new", text({ en: "New address. The old one no longer works.", de: "Neue Adresse. Die alte geht nicht mehr." }))} className="btn btn-line disabled:opacity-50">{text({ en: "New address", de: "Neue Adresse" })}</button>
                <button type="button" disabled={busy} onClick={() => void step("overlay-remove", text({ en: "The overlay is switched off.", de: "Die Einblendung ist ausgeschaltet." }))} className="btn btn-line hover:border-red-400 hover:text-red-400 disabled:opacity-50">{text({ en: "Switch off", de: "Ausschalten" })}</button>
              </div>
            </>
          ) : (
            <button type="button" disabled={busy || !state} onClick={() => void step("overlay-new", text({ en: "Here is your address.", de: "Hier ist deine Adresse." }))} className="btn btn-flow disabled:opacity-50">{text({ en: "Create an address", de: "Adresse erstellen" })}</button>
          )}
        </Block>

        <Block title={text({ en: "Home Assistant and Stream Deck", de: "Home Assistant und Stream Deck" })} note={text({ en: "Both use an API key of this server.", de: "Beide nutzen einen API-Schlüssel dieses Servers." })}>
          <p className="max-w-[62ch] text-foreground/80">
            {api
              ? text({ en: "Create a key that may read and change the queue, and put it in place of YOUR_KEY.", de: "Erstell einen Schlüssel, der die Warteschlange lesen und ändern darf, und setz ihn für YOUR_KEY ein." })
              : text({ en: "API keys come with Pro.", de: "API-Schlüssel gehören zu Pro." })}{" "}
            <button type="button" onClick={() => onOpen("api")} className="font-semibold text-primary underline-offset-4 hover:underline">{text({ en: "To the API keys", de: "Zu den API-Schlüsseln" })}</button>
          </p>
          <Example icon={<SiHomeassistant aria-hidden className="size-5 shrink-0" />} title={text({ en: "Home Assistant: song as a sensor, pause and skip as actions", de: "Home Assistant: Lied als Sensor, Pause und Weiter als Aktionen" })} hint={text({ en: "Goes into configuration.yaml. The key belongs into secrets.yaml.", de: "Kommt in die configuration.yaml. Der Schlüssel gehört in die secrets.yaml." })} code={HOME_ASSISTANT} />
          <Example icon={<SiElgato aria-hidden className="size-5 shrink-0" />} title={text({ en: "Stream Deck: one key per action", de: "Stream Deck: eine Taste pro Aktion" })} hint={text({ en: "Install the plugin “Web Requests” in the Stream Deck store. Put one request on each key, method POST, with these fields.", de: "Installier im Stream-Deck-Store das Plugin „Web Requests“. Leg auf jede Taste eine Anfrage, Methode POST, mit diesen Angaben." })} code={STREAM_DECK} />
        </Block>
        <p className="text-foreground/65">
          {text({ en: "Last.fm and ListenBrainz belong to a person and not to a server.", de: "Last.fm und ListenBrainz gehören zu einer Person und nicht zu einem Server." })}{" "}
          <Link href="/account?tab=linked" className="font-semibold text-primary underline-offset-4 hover:underline">{text({ en: "Connect them in your account", de: "Verbinde sie in deinem Konto" })}</Link>
        </p>
      </div>
    </>
  )
}

function Example({ icon, title, hint, code }: { icon: React.ReactNode; title: string; hint: string; code: string }) {
  const text = useText()
  return (
    <details className="group mt-4 border-t border-border/70 pt-4">
      <summary className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold hover:text-primary">{icon} {title}</summary>
      <p className="mt-2 max-w-[62ch] text-foreground/75">{hint}</p>
      <pre tabIndex={0} className="mt-3 overflow-x-auto rounded-lg border border-border bg-black/40 p-4 font-mono text-sm leading-relaxed">{code}</pre>
      <div className="mt-3"><CopyLink content={code} label={text({ en: "Copy", de: "Kopieren" })} /></div>
    </details>
  )
}
