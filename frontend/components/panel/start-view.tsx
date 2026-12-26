"use client"

import { ArrowRight, Check } from "lucide-react"
import { Cover } from "./cover"
import type { PanelServer } from "./server-switch"
import { Block, ViewHeader } from "./ui"
import { clock, useMusicList, usePlayer, type Track } from "./use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** First page of a server: what is on, what is still to do, what ran lately. */
export function StartView({ server, onOpen }: { server: PanelServer; onOpen: (view: string) => void }) {
  const text = useText()
  const { state, position, error } = usePlayer(server.id)
  const { value: history } = useMusicList<Track[]>(server.id, "history")
  const { value: dj } = useMusicList<{ selected: string[] }>(server.id, "dj")
  const song = state?.nowPlaying
  const listeners = state?.channels.find((channel) => channel.id === state.channelId)?.listeners ?? 0

  const steps = [
    { done: Boolean(song || history?.length), title: text({ en: "Play the first song", de: "Ersten Song spielen" }), body: text({ en: "With /play in Discord or right here.", de: "Mit /play in Discord oder gleich hier." }), view: "player" },
    { done: Boolean(dj?.selected.length), title: text({ en: "Choose a DJ role", de: "DJ-Rolle festlegen" }), body: text({ en: "So that not everyone can skip.", de: "Damit nicht jeder überspringen kann." }), view: "dj" },
    { done: false, title: text({ en: "Set the volume", de: "Lautstärke einstellen" }), body: text({ en: "The level the bot always starts with.", de: "So laut startet der Bot jedes Mal." }), view: "sound" },
  ]
  const open = steps.filter((step) => !step.done)

  return (
    <>
      <ViewHeader title={server.name} intro={error ?? (song ? text({ en: `${listeners} people are listening right now.`, de: `Gerade hören ${listeners} Leute zu.` }) : text({ en: "It is quiet at the moment.", de: "Gerade ist es still." }))} />

      <button type="button" onClick={() => onOpen("player")} className="group flex w-full items-center gap-4 rounded-2xl border border-border bg-[#150f1f] p-4 text-left transition-colors hover:border-primary sm:gap-6 sm:p-6">
        <Cover title={song?.title ?? "VectoBeat"} url={song?.artworkUrl} className="size-16 rounded-lg sm:size-24" />
        <span className="min-w-0 flex-1">
          <span className="block text-foreground/60">{song ? (state?.paused ? text({ en: "Paused", de: "Pausiert" }) : text({ en: "Playing now", de: "Läuft gerade" })) : text({ en: "Player", de: "Player" })}</span>
          <span className="font-display block truncate text-2xl font-extrabold sm:text-4xl">{song?.title ?? text({ en: "Start a song", de: "Song starten" })}</span>
          {song && (
            <span aria-hidden className="mt-3 flex items-center gap-3 text-sm tabular-nums text-foreground/60">
              {clock(position)}
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/15">
                <span className="block h-full rounded-full bg-linear-to-r from-[#ff8a1e] to-[#a874ff]" style={{ width: `${(position / song.duration) * 100}%` }} />
              </span>
              {clock(song.duration)}
            </span>
          )}
        </span>
        <ArrowRight className="hidden shrink-0 text-foreground/50 transition-transform group-hover:translate-x-1 group-hover:text-primary sm:block" size={28} />
      </button>

      <div className="mt-5 grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-card">
        {[
          { label: text({ en: "In the queue", de: "In der Warteschlange" }), value: String(state?.queueLength ?? 0), view: "player" },
          { label: text({ en: "Songs in the history", de: "Songs im Verlauf" }), value: String(history?.length ?? 0), view: "history" },
          { label: text({ en: "Plan", de: "Plan" }), value: server.plan, view: "plan" },
        ].map((entry) => (
          <button key={entry.label} type="button" onClick={() => onOpen(entry.view)} className="flex flex-col-reverse px-3 py-4 text-left transition-colors hover:bg-foreground/4 sm:px-6">
            <span className="text-sm text-foreground/60 sm:text-base">{entry.label}</span>
            <span className="font-display text-xl font-extrabold sm:text-3xl">{entry.value}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-2">
        <Block title={open.length === steps.length ? text({ en: "Three steps to start", de: "Drei Schritte zum Start" }) : text({ en: "First steps", de: "Erste Schritte" })}>
          <ul>
            {steps.map((step) => (
              <li key={step.view}>
                <button type="button" onClick={() => onOpen(step.view)} className="group flex w-full items-center gap-4 rounded-lg py-3 text-left">
                  <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-full border-2", step.done ? "border-emerald-400 bg-emerald-400 text-black" : "border-border")}>{step.done && <Check size={18} strokeWidth={3} />}</span>
                  <span className="min-w-0 flex-1">
                    <span className={cn("block font-semibold group-hover:text-primary", step.done && "text-foreground/55 line-through decoration-foreground/40")}>{step.title}{step.done && <span className="sr-only"> ({text({ en: "done", de: "erledigt" })})</span>}</span>
                    <span className="block text-[15px] text-foreground/60">{step.body}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Block>
        <Block
          title={text({ en: "Played lately", de: "Zuletzt gelaufen" })}
          actions={
            <button type="button" onClick={() => onOpen("history")} className="relative min-w-6 font-medium text-primary hover:underline">
              {text({ en: "All", de: "Alle" })} <span className="sr-only">{text({ en: "songs in the history", de: "Songs im Verlauf" })}</span>
            </button>
          }
        >
          {!history?.length && <p className="text-foreground/60">{text({ en: "Nothing yet.", de: "Noch nichts." })}</p>}
          <ol className="space-y-2.5">
            {history?.slice(0, 5).map((track, i) => (
              <li key={i} className="flex items-center gap-3">
                <Cover title={track.title} url={track.artworkUrl} className="size-10" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="block truncate text-sm text-foreground/60">{[track.author, track.requesterName].filter(Boolean).join(" · ")}</span>
                </span>
              </li>
            ))}
          </ol>
        </Block>
      </div>
    </>
  )
}
