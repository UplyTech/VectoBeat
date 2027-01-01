"use client"

/** What is still open. */
import { useEffect, useState } from "react"
import { soundSeenKey } from "../panel-room"
import { usePlayer } from "../player-context"
import type { PanelServer } from "../server-switch"
import { useMusicList, type Track } from "../use-music"
import { useText } from "@/lib/ui-language"

/** Only what is really open. Without anything open there is nothing here. */
export function ToDo({ server, history, ready, onOpen }: { server: PanelServer; history: Track[] | null; ready: boolean; onOpen: (_view: string) => void }) {
  const text = useText()
  const { state } = usePlayer()
  const { value: dj } = useMusicList<{ selected: string[] }>(server.id, "dj")
  const [soundSeen, setSoundSeen] = useState(true)
  useEffect(() => {
    try {
      setSoundSeen(window.localStorage.getItem(soundSeenKey(server.id)) === "1")
    } catch {
      // Storage blocked: better no step than one that never goes away.
    }
  }, [server.id])
  if (!ready || !history || !dj) return null

  const steps = [
    { open: !state?.nowPlaying && !history.length, title: text({ en: "Play the first song", de: "Erstes Lied spielen" }), body: text({ en: "Tap a mood above, or type /play in Discord.", de: "Tipp oben auf eine Stimmung oder schreib /play in Discord." }), view: "player" },
    { open: !dj.selected.length && !server.team, title: text({ en: "Choose a DJ role", de: "DJ-Rolle festlegen" }), body: text({ en: "Then not everyone can skip.", de: "Dann kann nicht jeder überspringen." }), view: "dj" },
    { open: !state?.volumeChosen && !soundSeen && !server.team, title: text({ en: "Set the volume", de: "Lautstärke einstellen" }), body: text({ en: "The level the bot always starts with.", de: "So laut startet der Bot jedes Mal." }), view: "sound" },
    { open: !history.length && !server.team, title: text({ en: "Move in from another bot", de: "Von einem anderen Bot umziehen" }), body: text({ en: "Bring playlists and habits along.", de: "Playlists und Gewohnheiten mitnehmen." }), view: "move" },
  ].filter((step) => step.open)
  const waiting = state?.nowPlaying && state.queueLength === 0 && state.loop === "off"
  if (!steps.length && !waiting) return null
  return (
    <section>
      <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: "Still to do", de: "Noch zu tun" })}</h2>
      <ul className="mt-3 border-t border-border">
        {[...(waiting ? [{ title: text({ en: "This is the last song", de: "Das ist das letzte Lied" }), body: text({ en: "After it the queue is empty.", de: "Danach ist die Warteschlange leer." }), view: "player" }] : []), ...steps].map((step) => (
          <li key={step.title} className="border-b border-border">
            <button type="button" onClick={() => onOpen(step.view)} className="group block w-full py-3.5 text-left">
              <span className="block font-semibold group-hover:text-primary">{step.title}</span>
              <span className="block text-base text-foreground/65">{step.body}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
