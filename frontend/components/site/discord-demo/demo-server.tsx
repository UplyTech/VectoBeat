"use client"

/** The server at the edge with its members. */
import Image from "next/image"
import { Hash, Volume2 } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { Tune } from "@/lib/sound/tunes"
import { MEMBERS, Face } from "./data"

export const DemoServer = ({ playing, current }: { playing: boolean; current: Tune | null }) => {
  const text = useText()

  return (
    <div className="border-b border-black/50 bg-[#141418] p-3 sm:border-b-0 sm:border-r">
      <p className="hidden items-center gap-2 rounded-md bg-white/8 px-2 py-1.5 text-base font-medium text-white sm:flex">
        <Hash size={18} className="text-white/50" /> {text({ en: "music", de: "musik" })}
      </p>
      <p className="flex items-center gap-2 px-2 py-1.5 text-base font-medium text-white/80 sm:mt-2">
        <Volume2 size={18} className="text-white/50" /> {text({ en: "Living room", de: "Wohnzimmer" })}
      </p>
      <ul className="flex gap-2 pl-2 sm:block sm:space-y-1 sm:pl-8">
        {MEMBERS.map((member) => (
          <li key={member.name} className="flex items-center gap-2 py-0.5 text-sm text-white/70">
            <Face member={member} className={cn("size-6 text-sm", playing && "ring-2 ring-emerald-400")} />
            <span className="max-sm:sr-only">{member.name}</span>
          </li>
        ))}
        {current && (
          <li className="flex items-center gap-2 py-0.5 text-sm text-white">
            <Image src="/logo.png" alt="" width={24} height={24} className={cn("size-6 rounded-full", playing && "ring-2 ring-emerald-400")} />
            <span>VectoBeat</span>
          </li>
        )}
      </ul>
    </div>
  )
}
