"use client"

import { Cover } from "./cover"
import { PlayingBars } from "./spinning-record"
import { usePlayer } from "./player-context"
import { PauseButton, Progress, SkipButton, Times, VolumeSlider } from "./transport"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** What is playing, on every page of the panel. A tap on the song opens the player. */
export function MiniPlayer({ onOpen }: { onOpen: () => void }) {
  const text = useText()
  const { state, away } = usePlayer()
  const song = state?.nowPlaying
  if (!song) return null
  return (
    <section aria-label={text({ en: "Small player", de: "Kleiner Player" })} className={cn("relative border-t border-border bg-[#120d1a]", away && "grayscale")}>
      <Progress className="absolute inset-x-0 top-0 h-0.5 rounded-none lg:hidden" />
      <fieldset disabled={away} className={cn("flex h-16 items-center gap-1 pr-2 lg:h-[76px] lg:gap-5 lg:px-5", away && "opacity-60")}>
        <button type="button" onClick={onOpen} className="group flex h-full min-w-0 flex-1 items-center gap-3 pl-3 text-left lg:max-w-[340px] lg:pl-0">
          <span className="relative shrink-0">
            <Cover title={song.title} url={song.artworkUrl} className="size-11 lg:size-12" />
            <span className="absolute bottom-1 right-1 flex rounded bg-black/70 p-1 text-sm"><PlayingBars playing={!state.paused && !away} /></span>
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold group-hover:text-primary">{song.title}</span>
            <span className="block truncate text-sm text-foreground/65">{song.author}</span>
          </span>
          <span className="sr-only">{text({ en: "Open the player", de: "Player öffnen" })}</span>
        </button>
        <PauseButton className="lg:border lg:border-foreground/20 lg:hover:border-primary lg:hover:text-primary" />
        <SkipButton />
        <span className="hidden min-w-0 flex-1 lg:block">
          <Progress className="h-1.5" />
          <span className="mt-1 block">
            <Times />
          </span>
        </span>
        <VolumeSlider className="hidden w-44 lg:flex" showNumber={false} />
      </fieldset>
    </section>
  )
}
