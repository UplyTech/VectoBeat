"use client"

/** What is playing right now. */
import { Ground } from "../ground"
import { Cover } from "../cover"
import { usePlayerColour } from "../cover-colour"
import { usePlayer } from "../player-context"
import { Faces, PauseButton, Progress, SkipButton, Times } from "../transport"
import { useText } from "@/lib/ui-language"

export function NowLoading() {
  const text = useText()
  return (
    <div role="status" className="flex items-center gap-6 rounded-2xl border border-border bg-[#21123a] p-5 sm:p-7">
      <span className="sr-only">{text({ en: "Loading", de: "Wird geladen" })}</span>
      <span className="size-20 shrink-0 rounded-xl bg-foreground/10 sm:size-32" />
      <span className="flex-1 space-y-3">
        <span className="block h-9 w-3/5 rounded-lg bg-foreground/10" />
        <span className="block h-5 w-2/5 rounded bg-foreground/10" />
      </span>
    </div>
  )
}

export function Now({ onOpen }: { onOpen: () => void }) {
  const text = useText()
  const { state } = usePlayer()
  const song = state?.nowPlaying ?? null
  const colour = usePlayerColour(song)
  const channel = state?.channels.find((entry) => entry.id === state.channelId)
  const people = state?.listeners ?? []
  if (!song) return null
  return (
    <section aria-label={text({ en: "Now playing", de: "Läuft gerade" })} className="relative overflow-hidden rounded-2xl border border-border bg-[#21123a] p-5 sm:p-7">
      <Ground colour={colour} />
      <div className="relative flex items-center gap-4 sm:gap-7">
        <Cover title={song.title} url={song.artworkUrl} className="size-20 rounded-xl sm:size-32" />
        <div className="min-w-0 flex-1">
          <button type="button" onClick={onOpen} className="block max-w-full text-left hover:text-primary">
            <span className="font-display line-clamp-2 text-2xl font-extrabold leading-tight sm:text-4xl">{song.title}</span>
            <span className="sr-only">{text({ en: "Open the player", de: "Player öffnen" })}</span>
          </button>
          <p className="mt-1 truncate text-foreground/70 sm:text-lg">{song.author}</p>
          {channel && (
            <p className="mt-3 hidden items-center gap-3 text-foreground/70 sm:flex">
              {people.length > 0 && <Faces people={people} />}
              {state?.paused ? text({ en: `Paused in ${channel.name}`, de: `Pausiert in ${channel.name}` }) : text({ en: `Playing in ${channel.name}`, de: `Läuft in ${channel.name}` })}
            </p>
          )}
        </div>
        <span className="hidden shrink-0 items-center gap-2 sm:flex">
          <PauseButton className="btn-flow size-16" size={28} />
          <SkipButton className="border border-foreground/20 hover:border-primary" />
        </span>
      </div>
      <div className="relative mt-5 flex items-center gap-4">
        <span className="min-w-0 flex-1">
          <Progress className="h-1.5" />
          <span className="mt-1.5 block"><Times /></span>
        </span>
        <span className="flex items-center gap-1 sm:hidden">
          <PauseButton className="btn-flow size-14" size={24} />
          <SkipButton />
        </span>
      </div>
    </section>
  )
}
