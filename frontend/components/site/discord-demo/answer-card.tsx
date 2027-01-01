"use client"

/** The answer of the bot under a command. */
import type { LucideIcon } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { loopSeconds, type Tune } from "@/lib/sound/tunes"
import { Bars, clock } from "./data"

export const AnswerCard = ({ entry, live, playing, elapsed, controls, run }: {
  entry: { id: number; kind: "song"; song: Tune }
  live: boolean
  playing: boolean
  elapsed: number
  controls: { command: string; label: string; Icon: LucideIcon }[]
  run: (raw: string) => void
}) => {
  const text = useText()

  return (
    <div className="mt-1.5 max-w-[430px] rounded-md border-l-4 bg-[#121215] p-3.5" style={{ borderColor: entry.song.tint }}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate font-semibold text-white">{entry.song.title}</p>
          <p className="text-sm text-white/60">{text(entry.song.style)}</p>
        </div>
        <Bars active={live && playing} tint={entry.song.tint} />
      </div>
      {live && (
        <>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/12">
            <div className="h-full rounded-full" style={{ width: `${(elapsed / loopSeconds(entry.song)) * 100}%`, background: entry.song.tint }} />
          </div>
          <p aria-hidden className="mt-1.5 flex justify-between text-sm tabular-nums text-white/65">
            <span>{clock(elapsed)}</span>
            <span>{clock(loopSeconds(entry.song))}</span>
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {controls.map(({ command, label, Icon }) => (
              <button key={command === "/resume" || command === "/pause" ? "toggle" : command} type="button" onClick={() => run(command)} className="flex min-h-9 items-center gap-1.5 rounded-md bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/18">
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
