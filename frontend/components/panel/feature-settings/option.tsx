"use client"

/** The right control for a setting. */
import { settingValue } from "../setting-words"
import { Switch } from "../ui"
import { T } from "@/components/site/t"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { getQueueLimitCap } from "@/lib/plan-capabilities"
import { defaultServerFeatureSettings, type ServerFeatureOption, type ServerFeatureSettings } from "@/lib/server-settings"
import { useText, useTr } from "@/lib/ui-language"
import { covers, SettingRow, type Common } from "./row"
import { HoursSetting, LimitSetting, NumberSetting } from "./numbers"
import { SliderSetting, Choice, ColourSetting, LongTextSetting, TextSetting } from "./controls"

export function Option({ option, settings, tier, onChange }: { option: ServerFeatureOption } & Common) {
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
