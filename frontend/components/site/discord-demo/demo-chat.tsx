"use client"

/** The conversation. */
import type { RefObject } from "react"
import Image from "next/image"
import type { LucideIcon } from "lucide-react"
import { SmartLink } from "../smart-link"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import type { Tune } from "@/lib/sound/tunes"
import { CHAT, Face, Bars, MEMBERS, type Entry } from "./data"
import { DemoEntry } from "./demo-entry"

export const DemoChat = ({ chat, lines, entries, current, playing, elapsed, controls, run }: {
  chat: RefObject<HTMLDivElement | null>
  lines: number
  entries: Entry[]
  current: Tune | null
  playing: boolean
  elapsed: number
  controls: { command: string; label: string; Icon: LucideIcon }[]
  run: (raw: string) => void
}) => {
  const text = useText()

  return (
    <div ref={chat} role="log" tabIndex={0} aria-label={text({ en: "Messages", de: "Nachrichten" })} className="flex h-[300px] flex-col gap-4 overflow-y-auto p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:h-[340px] [&>:first-child]:mt-auto">
      {CHAT.slice(0, lines).map((line) => (
        <div key={line.member.name} className="msg-in flex gap-3">
          <Face member={line.member} />
          <div className="min-w-0">
            <p className="text-base font-semibold" style={{ color: line.colour }}>{line.member.name}</p>
            <p className="text-base text-white/85">{text(line.words)}</p>
          </div>
        </div>
      ))}
      {lines < 2 && (
        <p className="flex items-center gap-2 text-sm text-white/60">
          <Bars active tint="#ffffff99" /> {text({ en: `${CHAT[lines].member.name} is typing …`, de: `${CHAT[lines].member.name} schreibt …` })}
        </p>
      )}
      {entries.map((entry) => {
        if (entry.kind === "command" || entry.kind === "chat") {
          return (
            <p key={entry.id} className="flex flex-wrap items-center gap-x-1.5 text-sm text-white/60">
              <Face member={MEMBERS[0]} className="mr-1 size-6 text-sm" />
              <span className="font-semibold text-primary">Mila</span> {text({ en: "used", de: "nutzt" })} <span className="rounded bg-[#5865f2]/25 px-1.5 py-0.5 font-medium text-[#c5caff]">{entry.text}</span>
            </p>
          )
        }
        if (entry.kind === "ask") {
          return (
            <div key={entry.id} className="msg-in flex gap-3">
              <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
              <div className="min-w-0">
                <p className="text-base font-semibold text-white">
                  VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1 py-px align-middle text-sm font-bold">APP</span>
                </p>
                <p className="text-base text-white/85">{text({ en: "Shall I play this on your server too? It costs nothing.", de: "Soll ich das auch auf deinem Server spielen? Kostet nichts." })}</p>
                <SmartLink link={LINKS.invite} className="btn btn-flow mt-2.5">{text({ en: "Yes, come along", de: "Ja, komm mit" })}</SmartLink>
              </div>
            </div>
          )
        }
        const live = entry.kind === "song" && entry.song === current && entry === entries.findLast((other) => other.kind === "song")
        return (
          <DemoEntry key={entry.id} entry={entry} live={live} playing={playing} elapsed={elapsed} controls={controls} run={run} />
        )
      })}
    </div>
  )
}
