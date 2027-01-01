"use client"

/** People and messages of the demo. */
import { cn } from "@/lib/utils"
import type { Tune } from "@/lib/sound/tunes"

export const MEMBERS = [
  { name: "Mila", tint: "#ff8a1e" },
  { name: "Kaya", tint: "#a874ff" },
  { name: "Jonas", tint: "#c9a7ff" },
]

export const CHAT = [
  { member: MEMBERS[1], colour: "#c9a7ff", words: { en: "everyone is here and it is dead quiet", de: "alle sind da und es ist totenstill" } },
  { member: MEMBERS[2], colour: "#7fe0d2", words: { en: "Mila, put something on", de: "Mila, mach mal was an" } },
]

export type Entry =
  | { id: number; kind: "chat"; author: number; text: string }
  | { id: number; kind: "command"; text: string }
  | { id: number; kind: "reply"; text: string }
  | { id: number; kind: "song"; song: Tune }
  | { id: number; kind: "ask" }

export const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

export const Face = ({ member, className }: { member: (typeof MEMBERS)[number]; className?: string }) => (
  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-black", className)} style={{ background: member.tint }}>
    {member.name[0]}
  </span>
)

export const Bars = ({ active, tint }: { active: boolean; tint: string }) => (
  <span aria-hidden className="flex h-4 items-end gap-[3px]">
    {[0, 1, 2, 3].map((i) => (
      <span key={i} className={cn("w-[3px] rounded-sm", active && "level-bar")} style={{ height: active ? "100%" : "25%", background: tint, animationDuration: `${0.7 + i * 0.13}s` }} />
    ))}
  </span>
)
