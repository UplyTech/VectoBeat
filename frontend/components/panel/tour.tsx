"use client"

import { useEffect, useState } from "react"
import { X } from "lucide-react"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"

const SEEN_KEY = "panel_tour_2027"
const STOPS: Array<{ view: string; title: Words; body: Words }> = [
  { view: "start", title: { en: "This is where every evening begins", de: "Hier beginnt jeder Abend" }, body: { en: "What is playing, one tap to music, and what is still to do.", de: "Was gerade läuft, ein Tipp zur Musik, und was noch zu tun ist." } },
  { view: "player", title: { en: "The player", de: "Der Player" }, body: { en: "Search songs, sort the queue, sing along. Everybody in the voice channel hears it at once.", de: "Lieder suchen, Warteschlange sortieren, mitsingen. Alle im Sprachkanal hören es sofort." } },
  { view: "playlists", title: { en: "Your playlists", de: "Eure Playlists" }, body: { en: "Collect songs here or bring a playlist from another service with its link.", de: "Sammelt hier Lieder oder holt eine Playlist über ihren Link von einem anderen Dienst." } },
  { view: "dj", title: { en: "Who may do what", de: "Wer was darf" }, body: { en: "Decide who may skip, change the volume or clear the queue.", de: "Leg fest, wer überspringen, die Lautstärke ändern oder die Warteschlange leeren darf." } },
  { view: "commands", title: { en: "All commands", de: "Alle Befehle" }, body: { en: "Everything the bot understands, with an example you can copy. That was it. Have fun!", de: "Alles, was der Bot versteht, mit einem Beispiel zum Kopieren. Das war es schon. Viel Spaß!" } },
]

/** Shows once per device what is new in the panel, and walks through it on request. */
export function Tour({ view, onOpen }: { view: string; onOpen: (_view: string) => void }) {
  const text = useText()
  const [offered, setOffered] = useState(false)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    try {
      setOffered(window.localStorage.getItem(SEEN_KEY) !== "1")
    } catch {
      // Storage blocked: better no tour than one that comes back on every visit.
    }
  }, [])
  const end = () => {
    setOffered(false)
    setAt(null)
    try {
      window.localStorage.setItem(SEEN_KEY, "1")
    } catch {
      // It was not offered without storage in the first place.
    }
  }
  const go = (stop: number) => {
    setAt(stop)
    onOpen(STOPS[stop].view)
  }

  if (at !== null) {
    const stop = STOPS[at]
    const last = at === STOPS.length - 1
    return (
      <section aria-live="polite" aria-label={text({ en: "Tour", de: "Rundgang" })} className="fixed inset-x-3 bottom-[calc(var(--panel-dock,0px)+0.75rem)] z-[60] rounded-2xl bg-[#2a1156] p-5 text-white shadow-[0_18px_50px_rgba(0,0,0,0.65)] sm:inset-x-auto sm:right-6 sm:w-96">
        <p className="text-[15px] text-[#e4d8ff]">{text({ en: `${at + 1} of ${STOPS.length}`, de: `${at + 1} von ${STOPS.length}` })}</p>
        <h2 className="mt-1 text-xl font-extrabold">{text(stop.title)}</h2>
        <p className="mt-2 text-[#e4d8ff]">{text(stop.body)}</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => (last ? end() : go(at + 1))} className="btn btn-sm btn-flow">{last ? text({ en: "Done", de: "Fertig" }) : text({ en: "Next", de: "Weiter" })}</button>
          {at > 0 && <button type="button" onClick={() => go(at - 1)} className="btn btn-sm btn-line">{text({ en: "Back", de: "Zurück" })}</button>}
          {!last && <button type="button" onClick={end} className="btn btn-sm btn-line">{text({ en: "End tour", de: "Rundgang beenden" })}</button>}
        </div>
      </section>
    )
  }
  if (!offered || view !== "start") return null
  return (
    <section className="mb-7 flex flex-wrap items-center gap-x-6 gap-y-3 border-l-2 border-primary pl-5">
      <p className="min-w-0 flex-1 basis-72"><strong className="font-semibold">{text({ en: "New look, same music.", de: "Neues Aussehen, gleiche Musik." })}</strong> {text({ en: "In a minute we show you where everything is.", de: "In einer Minute zeigen wir dir, wo alles ist." })}</p>
      <span className="flex items-center gap-2">
        <button type="button" onClick={() => go(0)} className="btn btn-sm btn-line">{text({ en: "Show me", de: "Zeig mal" })}</button>
        <button type="button" onClick={end} aria-label={text({ en: "No, thank you", de: "Nein, danke" })} className="grid size-10 place-items-center rounded-lg text-foreground/65 hover:text-foreground"><X aria-hidden size={18} /></button>
      </span>
    </section>
  )
}
