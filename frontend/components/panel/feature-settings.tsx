"use client"

import { useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { Lock } from "lucide-react"
import { Block, Switch } from "./ui"
import { T } from "@/components/site/t"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { getQueueLimitCap } from "@/lib/plan-capabilities"
import { SERVER_FEATURE_GROUPS, TIER_SEQUENCE, defaultServerFeatureSettings, type ServerFeatureOption, type ServerFeatureSettings } from "@/lib/server-settings"
import { useText, useTr } from "@/lib/ui-language"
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
      <div className={cn("shrink-0", wide && "w-full")}>{children}</div>
    </div>
  )
}

type Props = {
  groups: string[]
  settings: ServerFeatureSettings
  tier: MembershipTier
  saving: boolean
  loading: boolean
  onChange: <K extends keyof ServerFeatureSettings>(key: K, value: ServerFeatureSettings[K]) => void
  onToggleEvent: (event: string) => void
}

export function FeatureSettings({ groups, ...rest }: Props) {
  const text = useText()
  if (rest.loading) return <p className="text-foreground/60">{text({ en: "Loading settings …", de: "Einstellungen werden geladen …" })}</p>
  return (
    <>
      {SERVER_FEATURE_GROUPS.filter((group) => groups.includes(group.id)).map((group) => (
        <Block key={group.id} title={group.title} note={group.description}>
          {group.options.map((option) => (
            <Option key={option.key} option={option} {...rest} />
          ))}
        </Block>
      ))}
    </>
  )
}

function Option({ option, settings, tier, saving, onChange, onToggleEvent }: { option: ServerFeatureOption } & Omit<Props, "groups" | "loading">) {
  const tr = useTr()
  const id = `setting-${option.key}`
  const unlocked = covers(tier, option.minTier)
  const value = settings[option.key]
  const disabled = !unlocked || saving
  // The type of a value is fixed by its option; the settings object itself is a union.
  const change = (next: unknown) => onChange(option.key, next as never)
  const row = { id, label: <T>{option.label}</T>, description: <T>{option.description}</T>, lockedBy: unlocked ? undefined : option.minTier }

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
  if (option.type === "range") {
    const cap = getQueueLimitCap(tier)
    return (
      <SettingRow {...row} wide>
        <NumberSetting id={id} value={Number(value)} min={option.min ?? 0} max={cap ?? 250_000} disabled={disabled} onCommit={change} />
      </SettingRow>
    )
  }
  if (option.type === "multiselect") {
    const chosen = settings.webhookEvents
    return (
      <SettingRow {...row}>
        <div id={id} role="group" aria-label={tr(option.label)} aria-describedby={`${id}-hint`} className="flex flex-wrap gap-2">
          {(option.options ?? []).map((event) => (
            <button key={event} type="button" aria-pressed={chosen.includes(event)} disabled={disabled} onClick={() => onToggleEvent(event)} className={cn("min-h-9 rounded-md border px-3 text-[15px] disabled:opacity-50", chosen.includes(event) ? "border-primary bg-primary/15 text-primary" : "border-border text-foreground/70")}>
              <T>{event.replace(/_/g, " ")}</T>
            </button>
          ))}
        </div>
      </SettingRow>
    )
  }
  if (option.type === "color") {
    const colour = typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value) ? value : String(defaultServerFeatureSettings[option.key])
    return (
      <SettingRow {...row}>
        <span className="flex items-center gap-3">
          <code className="font-mono text-foreground/70">{colour.toUpperCase()}</code>
          <input id={id} type="color" aria-describedby={`${id}-hint`} value={colour} disabled={disabled} onChange={(event) => change(event.target.value.toUpperCase())} className="h-11 w-16 cursor-pointer rounded-lg border border-border bg-transparent p-1 disabled:opacity-50" />
        </span>
      </SettingRow>
    )
  }
  return (
    <SettingRow {...row} wide>
      <TextSetting id={id} value={typeof value === "string" ? value : ""} placeholder={option.placeholder} maxLength={option.maxLength ?? 32} disabled={disabled} onCommit={change} />
    </SettingRow>
  )
}

/** Saved when the field is left, not on every key. */
function TextSetting({ id, value, placeholder, maxLength, disabled, onCommit }: { id: string; value: string; placeholder?: string; maxLength: number; disabled: boolean; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <input id={id} value={draft} placeholder={placeholder} maxLength={maxLength} disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onBlur={() => draft.trim() !== value && onCommit(draft.trim())} className="field disabled:opacity-50" />
}

function NumberSetting({ id, value, min, max, disabled, onCommit }: { id: string; value: number; min: number; max: number; disabled: boolean; onCommit: (value: number) => void }) {
  const text = useText()
  const [draft, setDraft] = useState(String(value))
  useEffect(() => setDraft(String(value)), [value])
  const commit = (next: number) => {
    const safe = Math.min(max, Math.max(min, Math.round(next) || min))
    setDraft(String(safe))
    if (safe !== value) onCommit(safe)
  }
  return (
    <div>
      <div className="flex gap-2">
        <input id={id} type="number" inputMode="numeric" min={min} max={max} value={draft} disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onBlur={() => commit(Number(draft))} className="field min-w-0 disabled:opacity-50" />
        {[100, 500].filter((preset) => preset <= max).map((preset) => (
          <button key={preset} type="button" disabled={disabled} onClick={() => commit(preset)} className="btn btn-sm btn-line">
            {preset}
          </button>
        ))}
      </div>
      <p className="mt-1.5 text-sm text-foreground/55">{max >= 250_000 ? text({ en: `At least ${min}, no upper limit in your plan`, de: `Mindestens ${min}, dein Plan hat keine Obergrenze` }) : text({ en: `${min} to ${max} songs in your plan`, de: `${min} bis ${max} Songs in deinem Plan` })}</p>
    </div>
  )
}
