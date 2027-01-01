"use client"

/** What the bot does on its own. */
import Link from "next/link"
import { Volume2 } from "lucide-react"
import { usePlayer } from "../player-context"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** One line per bot, only if there are further ones. The chosen line is the player below. */
export function BotRows({ mayInvite }: { mayInvite: boolean }) {
  const text = useText()
  const { state, bot, pickBot } = usePlayer()
  const players = state?.players ?? []
  const rows = players.filter((row) => !row.locked && (row.onServer || mayInvite))
  if (rows.length < 2) {
    return mayInvite && players.some((row) => row.locked) ? (
      <p className="mb-4 text-foreground/65">{text({ en: "With Pro, further VectoBeats play in other channels at the same time.", de: "Mit Pro spielen weitere VectoBeats gleichzeitig in anderen Kanälen." })} <Link href="/pricing#pro" className="font-semibold text-primary hover:underline">{text({ en: "Look at Pro", de: "Pro ansehen" })}</Link></p>
    ) : null
  }
  return (
    <ul aria-label={text({ en: "Players on this server", de: "Player auf diesem Server" })} className="mb-4 border-y border-border">
      {rows.map((row) => {
        const channel = state?.channels.find((entry) => entry.id === row.channelId)?.name
        return (
          <li key={row.number} className="flex min-h-12 items-center gap-4 border-b border-border/70 last:border-0">
            {row.onServer ? (
              <button type="button" aria-pressed={row.number === bot} onClick={() => pickBot(row.number)} className={cn("flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left hover:text-primary", row.number === bot && "text-primary")}>
                <Volume2 aria-hidden size={18} className={cn("shrink-0", !channel && "opacity-35")} />
                <span className="min-w-0 truncate font-semibold">{channel ?? row.name}</span>
                <span className="min-w-0 truncate text-foreground/65">
                  {!channel ? text({ en: "free for another channel", de: "frei für einen weiteren Kanal" }) : row.song ? (row.paused ? text({ en: `${row.song}, paused`, de: `${row.song}, pausiert` }) : row.song) : text({ en: "silent", de: "gerade still" })}
                </span>
                {channel && <span className="ml-auto shrink-0 pr-2 text-sm text-foreground/60 max-sm:hidden">{row.name}</span>}
              </button>
            ) : (
              <>
                <span className="min-w-0 flex-1 text-foreground/65">{text({ en: `${row.name} can play in another channel at the same time.`, de: `${row.name} kann gleichzeitig in einem weiteren Kanal spielen.` })}</span>
                <a href={row.invite ?? "#"} target="_blank" rel="noopener noreferrer" className="shrink-0 font-semibold text-primary hover:underline">{text({ en: "Invite", de: "Einladen" })}</a>
              </>
            )}
          </li>
        )
      })}
    </ul>
  )
}
