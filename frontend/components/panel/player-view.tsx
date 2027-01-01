"use client"

import { useRef, useState } from "react"
import { ChevronDown } from "lucide-react"
import { BotAway } from "./bot-away"
import { LyricsPane } from "./lyrics"
import { usePlayer } from "./player-context"
import type { PanelServer } from "./server-switch"
import { SongSearch } from "./song-search"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { BotRows } from "./player/bot-rows"
import { Deck } from "./player/now-playing"
import { Queue } from "./player/queue"

export function PlayerView({ server }: { server: PanelServer }) {
  const text = useText()
  const { state, loading, away } = usePlayer()
  const [lyrics, setLyrics] = useState(false)
  const search = useRef<HTMLInputElement>(null)
  return (
    <>
      <h1 className="sr-only">{text({ en: "Player", de: "Player" })}</h1>
      <BotAway />
      {/* Without any answer nobody knows what is playing, so the page does not claim anything. */}
      <fieldset hidden={!loading && !state} disabled={away} className={cn("min-w-0", away && "opacity-60 grayscale")}>
        <BotRows mayInvite={!server.team} />
        <Deck server={server} loading={loading} />
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
          <div className="min-w-0">
            <SongSearch inputRef={search} />
            <Queue search={search} loading={loading || !state} />
          </div>
          <section className="rounded-xl border border-border bg-card p-5 lg:sticky lg:top-6 lg:p-6">
            <h2 className="font-sans text-lg font-semibold tracking-normal max-lg:hidden">{text({ en: "Lyrics", de: "Liedtext" })}</h2>
            <button type="button" aria-expanded={lyrics} onClick={() => setLyrics(!lyrics)} className="-m-2 flex min-h-11 w-[calc(100%+1rem)] items-center justify-between p-2 text-lg font-semibold lg:hidden">
              {text({ en: "Lyrics", de: "Liedtext" })} <ChevronDown aria-hidden size={20} className={cn("transition-transform", lyrics && "rotate-180")} />
            </button>
            <LyricsPane className={cn("mt-4", !lyrics && "max-lg:hidden")} />
          </section>
        </div>
      </fieldset>
    </>
  )
}
