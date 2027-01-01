/** What a typed command does. */
import { commandLine, englishLine } from "@/lib/command-names"
import type { Dispatch, RefObject, SetStateAction } from "react"
import { deck } from "@/lib/sound/deck"
import { TUNES, type Tune } from "@/lib/sound/tunes"
import type { Words } from "@/lib/i18n/translate"
import type { Entry } from "./data"

export const useDemoCommands = ({ touched, setLines, language, current, next, add, start, paused, setNext, text }: {
  touched: RefObject<boolean>
  setLines: Dispatch<SetStateAction<number>>
  language: "en" | "de" | "fr" | "es" | "it" | "nl" | "pl" | "pt" | "tr"
  current: Tune | null
  next: ({ readonly id: "low-tide"; readonly title: "Low Tide"; readonly style: { readonly en: "Lo-fi"; readonly de: "Lo-Fi" }; readonly bpm: 78; readonly bars: 8; readonly tint: "#c9a7ff" } | { readonly id: "last-train"; readonly title: "Last Train Home"; readonly style: { readonly en: "Synthwave"; readonly de: "Synthwave" }; readonly bpm: 104; readonly bars: 8; readonly tint: "#a874ff" } | { readonly id: "rooftop"; readonly title: "Rooftop Static"; readonly style: { readonly en: "House"; readonly de: "House" }; readonly bpm: 122; readonly bars: 8; readonly tint: "#ff8a1e" } | { readonly id: "loose-cable"; readonly title: "Loose Cable"; readonly style: { readonly en: "Rock"; readonly de: "Rock" }; readonly bpm: 132; readonly bars: 8; readonly tint: "#ff6b3d" })[]
  add: (...items: Array<Entry extends infer E ? (E extends Entry ? Omit<E, "id"> : never) : never>) => void
  start: (list: Tune[]) => void
  paused: boolean
  setNext: Dispatch<SetStateAction<({ readonly id: "low-tide"; readonly title: "Low Tide"; readonly style: { readonly en: "Lo-fi"; readonly de: "Lo-Fi" }; readonly bpm: 78; readonly bars: 8; readonly tint: "#c9a7ff" } | { readonly id: "last-train"; readonly title: "Last Train Home"; readonly style: { readonly en: "Synthwave"; readonly de: "Synthwave" }; readonly bpm: 104; readonly bars: 8; readonly tint: "#a874ff" } | { readonly id: "rooftop"; readonly title: "Rooftop Static"; readonly style: { readonly en: "House"; readonly de: "House" }; readonly bpm: 122; readonly bars: 8; readonly tint: "#ff8a1e" } | { readonly id: "loose-cable"; readonly title: "Loose Cable"; readonly style: { readonly en: "Rock"; readonly de: "Rock" }; readonly bpm: 132; readonly bars: 8; readonly tint: "#ff6b3d" })[]>>
  text: <T>(value: Words<T>) => T
}) => {
  return (raw: string) => {
    touched.current = true
    setLines(2)
    // Understood in the language of the page and in English, shown as Discord shows it.
    const typed = raw.trim()
    if (!typed) return
    const input = englishLine(typed.startsWith("/") ? typed : `/${typed}`, language)
    const [name, ...rest] = input.replace(/^\//, "").split(/\s+/)
    const argument = rest.join(" ").toLowerCase()
    const queue = current ? [current, ...next] : []
    add({ kind: "command", text: commandLine(input, language) })
    switch (name.toLowerCase()) {
      case "play": {
        const song = TUNES.find((entry) => argument && `${entry.title} ${entry.style.en}`.toLowerCase().includes(argument)) ?? TUNES.find((entry) => !queue.includes(entry)) ?? TUNES[0]
        if (!queue.length) return start([song])
        if (paused && song === current) return deck.resume()
        if (!queue.includes(song)) setNext([...next, song])
        return add({ kind: "reply", text: text({ en: `Added to the queue: ${song.title}`, de: `In der Warteschlange: ${song.title}` }) })
      }
      case "pause":
        deck.pause()
        return add({ kind: "reply", text: text({ en: "Paused. Continue with /resume.", de: "Pausiert. Weiter geht es mit /resume." }) })
      case "resume":
        deck.resume()
        return add({ kind: "reply", text: text({ en: "And on it goes.", de: "Weiter geht's." }) })
      case "skip": {
        if (!current) break
        return start(next.length ? next : [TUNES[(TUNES.indexOf(current) + 1) % TUNES.length]])
      }
      case "volume": {
        const level = Math.min(200, Math.max(0, Number.parseInt(argument, 10) || 100))
        deck.setVolume(level / 200)
        return add({ kind: "reply", text: text({ en: `Volume: ${level}%`, de: `Lautstärke: ${level} %` }) })
      }
      case "stop":
        deck.stop()
        setNext([])
        return add({ kind: "reply", text: text({ en: "Stopped. The queue is empty.", de: "Gestoppt. Die Warteschlange ist leer." }) })
      case "queue":
        return add({ kind: "reply", text: queue.length ? queue.map((song, i) => `${i + 1}. ${song.title}`).join("   ") : text({ en: "The queue is empty. Try /play.", de: "Die Warteschlange ist leer. Versuch /play." }) })
    }
    add({ kind: "reply", text: text({ en: "In this demo: /play, /pause, /resume, /skip, /queue, /volume, /stop", de: "In dieser Demo: /play, /pause, /resume, /skip, /queue, /volume, /stop" }) })
  }
}
