"use client"

/** One message in the demo. */
import Image from "next/image"
import type { LucideIcon } from "lucide-react"
import type { Tune } from "@/lib/sound/tunes"
import { AnswerCard } from "./answer-card"

export const DemoEntry = ({ entry, live, playing, elapsed, controls, run }: {
  entry: { id: number; kind: "reply"; text: string } | { id: number; kind: "song"; song: Tune }
  live: boolean
  playing: boolean
  elapsed: number
  controls: { command: string; label: string; Icon: LucideIcon }[]
  run: (raw: string) => void
}) => (
  <div className="flex gap-3">
    <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
    <div className="min-w-0 flex-1">
      <p className="text-base font-semibold text-white">
        VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1 py-px align-middle text-sm font-bold">APP</span>
      </p>
      {entry.kind === "reply" ? (
        <p className="text-base text-white/85">{entry.text}</p>
      ) : (
        <AnswerCard entry={entry} live={live} playing={playing} elapsed={elapsed} controls={controls} run={run} />
      )}
    </div>
  </div>
)
