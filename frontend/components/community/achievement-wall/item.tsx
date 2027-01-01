"use client"

/** One achievement. */
import { CATEGORIES, LEVELS, fillStep, metalOf, taskOf, type Achievement } from "@/lib/community/achievements"
import type { Unlock } from "@/lib/community/achievement-store"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { Emblem } from "../emblem"
import type { Points } from "../points-account"

export type Own = { unlocked: Unlock[]; counts: Record<string, number>; musicOn: boolean | null; points: Points; servers: Array<{ id: string; name: string; unlocked: Unlock[] }> }

export const TILTS = ["-rotate-3", "rotate-2", "-rotate-1", "rotate-3", "-rotate-2", "rotate-1"]
const DOTS: Record<string, string> = { bronze: "bg-[#c47a40]", silver: "bg-[#c3cad3]", gold: "bg-[#ecb63a]", platinum: "bg-[#cddaf5]" }

export function Item({ entry, level, count, tilt, size }: { entry: Achievement; /** null for guests */ level: number | null; count?: number; tilt: string; size: string }) {
  const text = useText()
  const locale = useLocale()
  const hidden = Boolean(entry.secret) && !level
  const shown = level === null ? (entry.secret ? 0 : Math.min(3, entry.steps.length)) : level
  const look = metalOf(entry, shown)
  // With everything won there is no next step; then the last one is described.
  const next = Math.min(entry.steps.length, (level ?? 0) + 1)
  const step = entry.steps[next - 1]
  const title = hidden ? text({ en: "Secret", de: "Geheim" }) : text(entry.title)
  return (
    <li>
      <div data-art className="flex shrink-0 items-end sm:min-h-28">
        <Emblem shape={CATEGORIES[entry.category].shape} motif={entry.motif} metal={look} secret={hidden} className={cn(size, tilt)} />
      </div>
      <div className="min-w-0">
      <h3 className="mt-5 text-xl font-semibold">{title}</h3>
      <p className="mt-0.5 opacity-80">
        {hidden ? text({ en: "You find out when it happens.", de: "Das merkst du, wenn es passiert." }) : fillStep(text(taskOf(entry, next)), step, locale)}
        {!hidden && count !== undefined && level !== null && level < entry.steps.length && <span className="whitespace-nowrap">{text({ en: ` (${count.toLocaleString(locale)} so far)`, de: ` (bisher ${count.toLocaleString(locale)})` })}</span>}
      </p>
      {level !== null && level > 0 && entry.steps.length > 1 && (
        <p className="mt-2 flex items-center gap-2">
          <span aria-hidden className="flex gap-1">{LEVELS.map((metal, index) => <span key={metal.id} className={cn("size-3 rounded-full", index < level ? DOTS[metal.id] : "border border-current opacity-35")} />)}</span>
          {text(LEVELS[level - 1].title)}
        </p>
      )}
      </div>
    </li>
  )
}
