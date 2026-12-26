import Image from "next/image"
import { Check } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** The window Discord shows when you invite the bot, so that nobody is surprised by it. */
export function DiscordInvite({ rights, words, className }: { rights: string[]; words: { asks: string; server: string; pick: string; confirm: string; back: string; label: string }; className?: string; children?: ReactNode }) {
  return (
    <figure role="img" aria-label={words.label} className={cn("overflow-hidden rounded-xl bg-[#232428] text-left text-white shadow-2xl shadow-black/60", className)}>
      <div aria-hidden>
        <div className="flex items-center gap-3 px-5 pt-5">
          <Image src="/logo.png" alt="" width={48} height={48} className="size-12 rounded-full" />
          <p className="leading-tight">
            <span className="block text-lg font-bold">VectoBeat</span>
            <span className="text-sm text-white/65">{words.asks}</span>
          </p>
        </div>
        <p className="mt-4 px-5 text-sm font-semibold text-white/70">{words.server}</p>
        <p className="mx-5 mt-1.5 rounded bg-[#1a1b1e] px-3 py-2.5 text-white/85">{words.pick}</p>
        <ul className="mt-4 space-y-2 border-y border-white/8 px-5 py-4">
          {rights.map((right) => (
            <li key={right} className="flex items-center gap-2.5 text-[15px]">
              <span className="grid size-5 shrink-0 place-items-center rounded bg-[#5865f2]"><Check size={14} strokeWidth={3} /></span>
              {right}
            </li>
          ))}
        </ul>
        <div className="flex items-center justify-between bg-[#1e1f22] px-5 py-3.5 text-[15px]">
          <span className="text-white/70">{words.back}</span>
          <span className="rounded bg-[#5865f2] px-5 py-2 font-semibold">{words.confirm}</span>
        </div>
      </div>
    </figure>
  )
}
