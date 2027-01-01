"use client"

/** The song that is playing and the vote to skip it. */
import { Check, SkipForward } from "lucide-react"
import { Cover } from "@/components/panel/cover"
import { clock, type Track } from "@/components/panel/use-music"
import { useText } from "@/lib/ui-language"
import { WORDS, type MemberState } from "./words"

export const CurrentSong = ({ song, position, state, vote, busy, more }: {
  song: Track | null
  position: number
  state: MemberState
  vote: (id?: string) => undefined
  busy: boolean
  more: (count: number) => string
}) => {
  const text = useText()

  return (
    <>{song ? (
      <>
        <div className="flex items-center gap-4 sm:gap-5">
          <Cover title={song.title} url={song.artworkUrl} className="size-20 sm:size-28" />
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-xl font-bold sm:text-2xl">{song.title}</p>
            <p className="truncate text-foreground/70">{song.author}</p>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 text-sm tabular-nums text-foreground/65">
          <span>{clock(position)}</span>
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/15">
            <span className="block h-full rounded-full bg-primary" style={{ width: `${song.duration ? Math.min(100, (position / song.duration) * 100) : 0}%` }} />
          </span>
          <span>{clock(song.duration)}</span>
        </div>
        {state.mayVote && state.skip && (
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="button" onClick={() => vote()} disabled={busy || state.skip.voted || !state.listening} className="btn btn-line disabled:opacity-55">
              {state.skip.voted ? <Check size={18} /> : <SkipForward size={18} />} {state.skip.voted ? text({ en: "You voted for skipping", de: "Du hast fürs Überspringen gestimmt" }) : text({ en: "Skip this song", de: "Dieses Lied überspringen" })}
            </button>
            <span className="text-foreground/65">{state.listening ? more(Math.max(1, state.skip.missing)) : text(WORDS.join_channel)}</span>
          </div>
        )}
      </>
    ) : (
      <p className="text-xl text-foreground/75">{text({ en: "Nothing is playing right now.", de: "Gerade läuft nichts." })}</p>
    )}</>
  )
}
