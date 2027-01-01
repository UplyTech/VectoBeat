"use client"

/** Music for a mood. */
import { useState } from "react"
import Image from "next/image"
import { Coffee, Focus, Gamepad2, PartyPopper, type LucideIcon } from "lucide-react"
import { usePlayer } from "../player-context"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { MOODS, type MoodId } from "@/lib/welcome"

const MOOD_LOOK: Record<MoodId, { Icon: LucideIcon; colour: string }> = {
  party: { Icon: PartyPopper, colour: "#ff8a1e" },
  focus: { Icon: Focus, colour: "#ffc48a" },
  chill: { Icon: Coffee, colour: "#a874ff" },
  gaming: { Icon: Gamepad2, colour: "#ff6b3d" },
}

/** One tap: the bot joins and plays. The biggest thing on the page as long as it is quiet. */
export function Moods({ first }: { first: boolean }) {
  const text = useText()
  const { act, state } = usePlayer()
  const [starting, setStarting] = useState<MoodId | null>(null)
  const start = async (mood: MoodId) => {
    setStarting(mood)
    const waits = Boolean(state?.nowPlaying)
    await act<{ added: number }>("mood", { mood }, { done: ({ added }) => (waits ? text({ en: `${added} songs added to the queue`, de: `${added} Lieder in der Warteschlange` }) : text({ en: `Music is playing. ${added} songs are ready.`, de: `Die Musik läuft. ${added} Lieder stehen bereit.` })) })
    setStarting(null)
  }
  return (
    <section aria-labelledby="moods" className={cn(!first && "mt-9", first && "relative overflow-hidden rounded-2xl bg-[#21123a] p-5 sm:p-9")}>
      {first && <Image src="/3d/record-04.webp" alt="" width={420} height={420} className="absolute -right-24 -top-28 opacity-80 max-xl:hidden" priority />}
      <div className="relative">
        <h2 id="moods" className={cn(first ? "max-w-[14ch] text-3xl font-extrabold sm:text-5xl" : "font-sans text-lg font-semibold tracking-normal")}>{first ? text({ en: "What kind of evening is it?", de: "Was wird das für ein Abend?" }) : text({ en: "Something different?", de: "Lust auf etwas anderes?" })}</h2>
        {first && <p className="mt-3 max-w-[44ch] text-lg text-foreground/70">{text({ en: "One tap and the bot joins and plays.", de: "Ein Tipp, und der Bot kommt dazu und spielt." })}</p>}
        <div className={cn("grid grid-cols-2 gap-2.5 lg:grid-cols-4", first ? "mt-7 sm:gap-3" : "mt-3")}>
          {MOODS.map(({ id, name, note }) => {
            const { Icon, colour } = MOOD_LOOK[id]
            return (
              <button key={id} type="button" disabled={starting !== null} aria-busy={starting === id} onClick={() => void start(id)} style={{ "--mood": colour } as React.CSSProperties} className={cn("group rounded-xl border border-border bg-[#2b1459]/60 text-left backdrop-blur-sm transition-[transform,background-color] hover:-translate-y-0.5 hover:bg-[#3b1d78] active:scale-[0.98] disabled:opacity-60", first ? "flex flex-col items-start p-4 sm:p-5" : "flex min-h-14 items-center gap-3 px-4 py-2.5")}>
                <Icon aria-hidden size={first ? 30 : 22} className={cn("shrink-0 text-(--mood)", starting === id && "animate-pulse")} />
                <span className={cn("block font-semibold", first && "mt-4 text-lg sm:text-xl")}>{starting === id ? text({ en: "Starting …", de: "Geht los …" }) : text(name)}</span>
                {first && <span className="mt-1 block text-base leading-snug text-foreground/70 max-sm:hidden">{text(note)}</span>}
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
