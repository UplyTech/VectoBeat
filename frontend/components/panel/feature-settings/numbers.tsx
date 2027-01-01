"use client"

/** Numbers, limits and hours. */
import { useEffect, useState, type ReactNode } from "react"
import { aheadOfUtc, fromUtcWindow, toUtcWindow } from "../hours"
import { Switch } from "../ui"
import type { MembershipTier } from "@/lib/memberships"
import { PLAN_SONG_MINUTES } from "@/lib/server-settings"
import { useLocale, useText, useTr } from "@/lib/ui-language"
import { SettingRow } from "./row"

export function NumberSetting({ id, value, min, max, disabled, onCommit }: { id: string; value: number; min: number; max: number; disabled: boolean; onCommit: (value: number) => void }) {
  const text = useText()
  const locale = useLocale()
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = () => {
    const safe = Math.min(max, Math.max(min, Math.round(Number(draft)) || min))
    setDraft(String(safe))
    if (safe !== value) onCommit(safe)
  }
  const most = max.toLocaleString(locale)
  return (
    <div>
      <input id={id} type="number" inputMode="numeric" min={min} max={max} value={draft} disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} onBlur={commit} className="field disabled:opacity-50" />
      <p className="mt-1.5 text-sm text-foreground/60">{text({ en: `${min} to ${most} songs`, de: `${min} bis ${most} Lieder` })}</p>
    </div>
  )
}

const LIMITS = { maxSongMinutes: [5, 7, 10, 15, 20, 30, 60, 120, 180], songsPerPerson: [1, 2, 3, 5, 10, 20, 50] }

/** A handful of sensible limits instead of a number field. */
export function LimitSetting({ id, kind, value, tier, onCommit }: { id: string; kind: keyof typeof LIMITS; value: number; tier: MembershipTier; onCommit: (value: number) => void }) {
  const text = useText()
  const cap = kind === "maxSongMinutes" ? PLAN_SONG_MINUTES[tier] : null
  const steps = [...new Set([...LIMITS[kind], ...(value > 0 ? [value] : [])])].filter((step) => cap === null || step < cap || step === value).sort((a, b) => a - b)
  const none = cap === null ? text({ en: "No limit", de: "Keine Grenze" }) : text({ en: `${cap} minutes, the most in this plan`, de: `${cap} Minuten, mehr geht in diesem Plan nicht` })
  const name = (step: number) =>
    kind === "maxSongMinutes" ? text({ en: `${step} minutes`, de: `${step} Minuten` }) : step === 1 ? text({ en: "1 song", de: "1 Lied" }) : text({ en: `${step} songs`, de: `${step} Lieder` })
  return (
    <select id={id} value={value} aria-describedby={`${id}-hint`} onChange={(event) => onCommit(Number(event.target.value))} className="field">
      <option value={0}>{none}</option>
      {steps.map((step) => (
        <option key={step} value={step}>
          {name(step)}
        </option>
      ))}
    </select>
  )
}

/** The bot counts in UTC. People see and enter the time on their own clock. */
export function HoursSetting({ row, value, disabled, onCommit }: { row: { id: string; label: ReactNode; description: ReactNode; lockedBy?: MembershipTier }; value: string; disabled: boolean; onCommit: (value: string) => void }) {
  const text = useText()
  const tr = useTr()
  const [hours, setHours] = useState<[string, string] | null>(null)
  useEffect(() => setHours(fromUtcWindow(value, aheadOfUtc())), [value])
  const store = (next: [string, string] | null) => {
    setHours(next)
    const stored = next ? toUtcWindow(next[0], next[1], aheadOfUtc()) : ""
    if (stored !== value) onCommit(stored)
  }
  const names = [text({ en: "From", de: "Von" }), text({ en: "Until", de: "Bis" })]
  return (
    <SettingRow {...row}>
      <div className="flex flex-wrap items-end gap-4">
        {hours &&
          ([0, 1] as const).map((side) => (
            <label key={side} className="grid gap-1 text-sm text-foreground/70">
              {names[side]}
              <input
                type="time"
                value={hours[side]}
                disabled={disabled}
                onChange={(event) => event.target.value && setHours(side === 0 ? [event.target.value, hours[1]] : [hours[0], event.target.value])}
                onBlur={() => store(hours)}
                className="field w-36 disabled:opacity-50"
              />
            </label>
          ))}
        <Switch id={row.id} describedBy={`${row.id}-hint`} checked={Boolean(hours)} disabled={disabled} onChange={(on) => store(on ? ["00:00", "06:00"] : null)} label={tr("Only at certain times")} />
      </div>
    </SettingRow>
  )
}
