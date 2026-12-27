"use client"

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import Link from "next/link"
import { Lock } from "lucide-react"
import { aheadOfUtc, fromUtcWindow, toUtcWindow } from "./hours"
import { settingValue } from "./setting-words"
import { Block, Switch } from "./ui"
import { T } from "@/components/site/t"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { getQueueLimitCap } from "@/lib/plan-capabilities"
import { PLAN_SONG_MINUTES, SERVER_FEATURE_GROUPS, TIER_SEQUENCE, defaultServerFeatureSettings, type ServerFeatureOption, type ServerFeatureSettings } from "@/lib/server-settings"
import { useLocale, useText, useTr } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const covers = (tier: MembershipTier, needed?: MembershipTier) => !needed || TIER_SEQUENCE.indexOf(tier) >= TIER_SEQUENCE.indexOf(needed)

/** One setting: name and explanation on the left, the control on the right. */
export function SettingRow({ id, label, description, lockedBy, wide, children }: { id: string; label: ReactNode; description?: ReactNode; lockedBy?: MembershipTier; wide?: boolean; children: ReactNode }) {
  const text = useText()
  return (
    <div className={cn("flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-border/70 py-4 first:pt-0 last:border-0 last:pb-0", wide && "sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,320px)]")}>
      <div className="min-w-0 flex-1 basis-56">
        <label htmlFor={id} className="font-semibold">
          {label}
        </label>
        {description && (
          <p id={`${id}-hint`} className="mt-0.5 max-w-[62ch] text-[15px] text-foreground/60">
            {description}
          </p>
        )}
        {lockedBy && (
          <Link href={lockedBy === "enterprise" ? "/enterprise" : `/pricing#${lockedBy}`} className="mt-1 inline-flex min-h-6 items-center gap-1.5 text-[15px] font-medium text-primary hover:underline">
            <Lock size={14} /> {text({ en: `With ${MEMBERSHIP_TIERS[lockedBy].name}`, de: `Mit ${MEMBERSHIP_TIERS[lockedBy].name}` })}
          </Link>
        )}
      </div>
      <div className={cn("max-w-full shrink-0", wide && "w-full")}>{children}</div>
    </div>
  )
}

type Common = {
  settings: ServerFeatureSettings
  tier: MembershipTier
  onChange: (_updates: Partial<ServerFeatureSettings>) => void
}
type Props = Common & {
  groups: string[]
  loading: boolean
  /** Settings that are not shown, for example because they need another one first. */
  hide?: Array<keyof ServerFeatureSettings>
  /** More rows at the end of a group. */
  extra?: Record<string, ReactNode>
}

export function FeatureSettings({ groups, loading, hide = [], extra = {}, ...rest }: Props) {
  if (loading) return <SettingsLoading />
  return (
    <>
      {SERVER_FEATURE_GROUPS.filter((group) => groups.includes(group.id)).map((group) => (
        <Block key={group.id} title={group.title} note={group.description}>
          {group.options.filter((option) => !hide.includes(option.key)).map((option) => (
            <Option key={option.key} option={option} {...rest} />
          ))}
          {extra[group.id]}
        </Block>
      ))}
    </>
  )
}

/** Grey rows of about the height of the settings. */
export function SettingsLoading() {
  const text = useText()
  return (
    <div role="status" className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <span className="sr-only">{text({ en: "Loading settings", de: "Einstellungen werden geladen" })}</span>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden className="flex items-center justify-between gap-8 border-b border-border/70 py-5 last:border-0">
          <span className="h-4 w-48 rounded bg-foreground/10" />
          <span className="h-9 w-28 rounded-lg bg-foreground/10" />
        </div>
      ))}
    </div>
  )
}

function Option({ option, settings, tier, onChange }: { option: ServerFeatureOption } & Common) {
  const tr = useTr()
  const text = useText()
  const id = `setting-${option.key}`
  const unlocked = covers(tier, option.minTier)
  const value = settings[option.key]
  const disabled = !unlocked
  // The type of a value is fixed by its option; the settings object itself is a union.
  const change = (next: unknown) => onChange({ [option.key]: next } as Partial<ServerFeatureSettings>)
  const row = { id, label: <T>{option.label}</T>, description: <T>{option.description}</T>, lockedBy: unlocked ? undefined : option.minTier }

  if (option.key === "automationWindow") return <HoursSetting row={row} value={String(value)} disabled={disabled} onCommit={change} />
  if (option.key === "maxSongMinutes" || option.key === "songsPerPerson") {
    return (
      <SettingRow {...row} wide>
        <LimitSetting id={id} kind={option.key} value={Number(value)} tier={tier} onCommit={change} />
      </SettingRow>
    )
  }
  if (option.type === "boolean") {
    return (
      <SettingRow {...row}>
        <Switch id={id} describedBy={`${id}-hint`} checked={Boolean(value)} disabled={disabled} onChange={change} label={tr(option.label)} />
      </SettingRow>
    )
  }
  if (option.type === "select") {
    const choices = option.choices ?? []
    return (
      <SettingRow {...row} wide>
        <select id={id} value={String(value ?? choices[0]?.value)} disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => change(event.target.value)} className="field disabled:opacity-50">
          {choices.map((choice) => (
            <option key={choice.value} value={choice.value} disabled={!covers(tier, choice.minTier)}>
              {tr(choice.label)}
              {covers(tier, choice.minTier) ? "" : ` (${MEMBERSHIP_TIERS[choice.minTier as MembershipTier].name})`}
            </option>
          ))}
        </select>
      </SettingRow>
    )
  }
  if (option.type === "range" && option.unit === "minutes") {
    return (
      <SettingRow {...row} wide>
        <SliderSetting id={id} value={Number(value)} min={option.min ?? 1} max={option.max ?? 60} step={option.step ?? 1} disabled={disabled} show={(minutes) => settingValue(option.key, minutes, text, tr)} onCommit={change} />
      </SettingRow>
    )
  }
  if (option.type === "range") {
    return (
      <SettingRow {...row} wide>
        <NumberSetting id={id} value={Number(value)} min={option.min ?? 0} max={getQueueLimitCap(tier) ?? option.max ?? 50_000} disabled={disabled} onCommit={change} />
      </SettingRow>
    )
  }
  if (option.type === "multiselect") {
    const chosen = settings[option.key] as string[]
    return (
      <SettingRow {...row}>
        <div id={id} role="group" aria-label={tr(option.label)} aria-describedby={`${id}-hint`} className="flex flex-wrap gap-2">
          {(option.options ?? []).map((entry) => (
            <Choice key={entry.value} on={chosen.includes(entry.value)} disabled={disabled} onClick={() => change(chosen.includes(entry.value) ? chosen.filter((other) => other !== entry.value) : [...chosen, entry.value])}>
              <T>{entry.label}</T>
            </Choice>
          ))}
        </div>
      </SettingRow>
    )
  }
  if (option.type === "color") {
    const colour = typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : String(defaultServerFeatureSettings[option.key])
    return (
      <SettingRow {...row}>
        <ColourSetting id={id} value={colour} disabled={disabled} onCommit={change} />
      </SettingRow>
    )
  }
  if (option.key === "blockedSongs") {
    return (
      <SettingRow {...row} wide>
        <LongTextSetting id={id} value={String(value ?? "")} maxLength={option.maxLength ?? 1000} onCommit={change} />
      </SettingRow>
    )
  }
  return (
    <SettingRow {...row} wide>
      <TextSetting id={id} value={typeof value === "string" ? value : ""} placeholder={option.placeholder} maxLength={option.maxLength ?? 32} disabled={disabled} onCommit={change} />
    </SettingRow>
  )
}

/** One of several answers, next to each other. */
export function Choice({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={cn("min-h-11 rounded-md border px-3.5 text-[15px] disabled:opacity-50 sm:min-h-9", on ? "border-primary bg-primary/15 text-primary" : "border-border text-foreground/75 hover:border-foreground/40")}>
      {children}
    </button>
  )
}

/** Saved when the field is left or Enter is pressed, not on every key. */
export function TextSetting({ id, value, placeholder, maxLength, disabled = false, type = "text", onCommit }: { id: string; value: string; placeholder?: string; maxLength: number; disabled?: boolean; type?: "text" | "url" | "email"; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <input id={id} type={type} value={draft} placeholder={placeholder} maxLength={maxLength} disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} onBlur={() => draft.trim() !== value && onCommit(draft.trim())} className="field disabled:opacity-50" />
}

function LongTextSetting({ id, value, maxLength, onCommit }: { id: string; value: string; maxLength: number; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <textarea id={id} rows={3} value={draft} maxLength={maxLength} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onBlur={() => draft.trim() !== value && onCommit(draft.trim())} className="field" />
}

/** Saved when the handle is let go. */
export function SliderSetting({ id, value, min, max, step, disabled = false, show, onCommit }: { id: string; value: number; min: number; max: number; step: number; disabled?: boolean; show: (value: number) => string; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = () => draft !== value && onCommit(draft)
  return (
    <span className="grid gap-1">
      <input id={id} type="range" min={min} max={max} step={step} value={draft} disabled={disabled} aria-describedby={`${id}-hint`} aria-valuetext={show(draft)} onChange={(event) => setDraft(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="slider w-full" style={{ "--fill": `${((draft - min) / (max - min)) * 100}%` } as CSSProperties} />
      <span className="text-right tabular-nums">{show(draft)}</span>
    </span>
  )
}

/** The picker reports every step on the way to a colour. The last one is saved. */
function ColourSetting({ id, value, disabled, onCommit }: { id: string; value: string; disabled: boolean; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  const commit = useRef(onCommit)
  useEffect(() => {
    commit.current = onCommit
  })
  useEffect(() => setDraft(value), [value])
  useEffect(() => {
    if (draft.toUpperCase() === value.toUpperCase()) return
    const timer = window.setTimeout(() => commit.current(draft.toUpperCase()), 600)
    return () => window.clearTimeout(timer)
  }, [draft, value])
  return (
    <span className="flex items-center gap-3">
      <code className="font-mono text-foreground/70">{draft.toUpperCase()}</code>
      <input id={id} type="color" aria-describedby={`${id}-hint`} value={draft} disabled={disabled} onChange={(event) => setDraft(event.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-border bg-transparent p-1 disabled:opacity-50" />
    </span>
  )
}

function NumberSetting({ id, value, min, max, disabled, onCommit }: { id: string; value: number; min: number; max: number; disabled: boolean; onCommit: (value: number) => void }) {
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
function LimitSetting({ id, kind, value, tier, onCommit }: { id: string; kind: keyof typeof LIMITS; value: number; tier: MembershipTier; onCommit: (value: number) => void }) {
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
function HoursSetting({ row, value, disabled, onCommit }: { row: { id: string; label: ReactNode; description: ReactNode; lockedBy?: MembershipTier }; value: string; disabled: boolean; onCommit: (value: string) => void }) {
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
                className="field w-32 disabled:opacity-50"
              />
            </label>
          ))}
        <Switch id={row.id} describedBy={`${row.id}-hint`} checked={Boolean(hours)} disabled={disabled} onChange={(on) => store(on ? ["00:00", "06:00"] : null)} label={tr("Only at certain times")} />
      </div>
    </SettingRow>
  )
}
