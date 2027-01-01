"use client"

import { Pause, Play } from "lucide-react"
import { SkullToy } from "./skull-toy"
import { Words } from "./words"
import { deck } from "@/lib/sound/deck"
import { TUNES } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { useText } from "@/lib/ui-language"
import { Turntable, START } from "./record-deck/turntable"
import { Desk } from "./record-deck/desk"
import { SleeveArt } from "./record-deck/sleeve-art"

export { SleeveArt } from "./record-deck/sleeve-art"

/** The part of the home page to touch: a record that can be pulled back and forth, a mixing desk and the skull. */
export function RecordDeck() {
  const text = useText()
  const { tune, playing, loading, failed } = useDeck()
  return (
    <section className="wrap pt-28" aria-labelledby="deck-title">
      <div className="grid items-end gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <h2 id="deck-title" className="text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Go on, touch it.", de: "Fass ruhig alles an." })}</Words></h2>
        <p className="text-lg text-foreground/75">
          {text({ en: "Turn the record and you hear it, forwards and backwards. Push the faders. And yes, the skull notices when you poke it.", de: "Dreh an der Platte, und du hörst es, vorwärts wie rückwärts. Schieb an den Reglern. Und ja, der Totenkopf merkt es, wenn du ihn anstupst." })}
        </p>
      </div>
      <div className="mt-10 grid grid-cols-6 items-end gap-x-2 gap-y-8 sm:gap-x-4 lg:grid-cols-[minmax(0,15fr)_minmax(0,7.6fr)_minmax(0,6fr)]">
        <Turntable className="col-span-6 lg:col-span-1 lg:translate-y-3" />
        <Desk className="col-span-4 lg:col-span-1" />
        <SkullToy className="col-span-2 max-lg:-ml-4 max-lg:self-center lg:col-span-1" />
      </div>
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-5">
        <button type="button" onClick={() => (tune ? (playing ? deck.pause() : deck.resume()) : void deck.play(START))} className="btn btn-lg bg-white text-black hover:bg-primary">
          {playing ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />} {playing ? text({ en: "Stop the record", de: "Platte anhalten" }) : text({ en: "Start the record", de: "Platte starten" })}
        </button>
        <ul className="flex flex-wrap gap-2.5" aria-label={text({ en: "Choose a record", de: "Platte wählen" })}>
          {TUNES.map((entry) => (
            <li key={entry.id}>
              <button type="button" aria-pressed={entry === tune} onClick={() => void deck.play(entry.id)} className="group flex items-center gap-3 rounded-lg pr-4 text-left hover:text-primary aria-pressed:text-primary">
                <SleeveArt tune={entry} className="size-14 shrink-0 rounded-md transition-transform duration-200 group-hover:-translate-y-1 group-aria-pressed:-translate-y-1 sm:size-16" />
                <span className="font-semibold">{text(entry.style)}</span>
              </button>
            </li>
          ))}
        </ul>
        <p role="status" className="text-foreground/65">
          {failed ? text({ en: "This browser cannot play it. Try another one, or listen in Discord.", de: "Dieser Browser kann das nicht abspielen. Versuch einen anderen, oder hör in Discord rein." }) : loading ? text({ en: "The record is coming …", de: "Platte kommt …" }) : null}
        </p>
      </div>
    </section>
  )
}
