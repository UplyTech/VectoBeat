"use client"

import { Choice, SettingRow, SliderSetting } from "./feature-settings"
import { settingValue } from "./setting-words"
import { Block } from "./ui"
import type { RightsMode, ServerFeatureSettings } from "@/lib/server-settings"
import { useText } from "@/lib/ui-language"

type Key = "addMode" | "skipMode" | "sortMode"
const ROWS: Array<{ key: Key; label: { en: string; de: string }; hint: { en: string; de: string } }> = [
  { key: "addMode", label: { en: "Add songs", de: "Lieder hinzufügen" }, hint: { en: "With /play or on the page for members", de: "Mit /play oder auf der Seite für Mitglieder" } },
  { key: "skipMode", label: { en: "Skip songs", de: "Lieder überspringen" }, hint: { en: "With /skip or the button below the message", de: "Mit /skip oder dem Knopf unter der Nachricht" } },
  { key: "sortMode", label: { en: "Sort the queue", de: "Warteschlange sortieren" }, hint: { en: "Move, shuffle, remove songs and empty it", de: "Verschieben, mischen, Lieder entfernen und leeren" } },
]
const MODES: Array<{ value: Exclude<RightsMode, "auto">; label: { en: string; de: string } }> = [
  { value: "everyone", label: { en: "Everyone", de: "Alle" } },
  { value: "vote", label: { en: "Vote", de: "Abstimmung" } },
  { value: "dj", label: { en: "DJs", de: "DJs" } },
]

/** The same sum as votes_needed in bot/src/services/song_rules.py. */
export const votesNeeded = (listeners: number, percent: number) => Math.max(1, Math.min(listeners, Math.floor((listeners * percent) / 100) + 1))
const EXAMPLE = 8

/** As long as nobody has chosen, the bot goes by the DJ roles. */
export const rightInForce = (key: Key, settings: ServerFeatureSettings, hasDjRoles: boolean): Exclude<RightsMode, "auto"> => {
  const chosen = settings[key]
  if (chosen !== "auto") return chosen
  return hasDjRoles && !(key === "addMode" && settings.collaborativeQueue) ? "dj" : "everyone"
}

export function RightsSettings({ settings, hasDjRoles, onChange }: { settings: ServerFeatureSettings; /** null until the bot has answered */ hasDjRoles: boolean | null; onChange: (_updates: Partial<ServerFeatureSettings>) => void }) {
  const text = useText()
  const inForce = ROWS.map((row) => rightInForce(row.key, settings, Boolean(hasDjRoles)))
  return (
    <Block title={text({ en: "Who may do what?", de: "Wer darf was?" })} note={text({ en: "DJs and people who manage the server may always do everything.", de: "DJs und Leute, die den Server verwalten, dürfen immer alles." })}>
      {ROWS.map((row, i) => (
        <div key={row.key} role="group" aria-labelledby={`right-${row.key}`} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-b border-border/70 py-4 last:border-0 last:pb-0">
          <div className="min-w-0 flex-1 basis-56">
            <p id={`right-${row.key}`} className="font-semibold">
              {text(row.label)}
            </p>
            <p className="mt-0.5 text-[15px] text-foreground/60">{text(row.hint)}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {MODES.map((mode) => (
              <Choice key={mode.value} on={inForce[i] === mode.value} onClick={() => settings[row.key] !== mode.value && onChange({ [row.key]: mode.value })}>
                {text(mode.label)}
              </Choice>
            ))}
          </div>
        </div>
      ))}
      {/* /voteskip also works while everyone may skip. Only the DJ rule switches votes off. */}
      {inForce[1] !== "dj" && (
        <div className="border-t border-border/70 pt-4">
          <SettingRow
            id="vote-percent"
            label={text({ en: "Votes to skip", de: "Stimmen zum Überspringen" })}
            description={text({ en: `With ${EXAMPLE} listeners, ${votesNeeded(EXAMPLE, settings.voteSkipPercent)} votes are needed.`, de: `Bei ${EXAMPLE} Zuhörern ${votesNeeded(EXAMPLE, settings.voteSkipPercent) === 1 ? "ist 1 Stimme" : `sind ${votesNeeded(EXAMPLE, settings.voteSkipPercent)} Stimmen`} nötig.` })}
            wide
          >
            <SliderSetting id="vote-percent" value={settings.voteSkipPercent} min={10} max={100} step={5} show={(percent) => settingValue("voteSkipPercent", percent, text, String)} onCommit={(voteSkipPercent) => onChange({ voteSkipPercent })} />
          </SettingRow>
        </div>
      )}
      {(inForce[0] === "vote" || inForce[2] === "vote") && <p className="mt-4 text-[15px] text-foreground/65">{text({ en: "Votes on adding and sorting need more than half of the listeners. A DJ needs no vote.", de: "Abstimmungen übers Hinzufügen und Sortieren brauchen mehr als die Hälfte der Zuhörer. DJs brauchen keine Abstimmung." })}</p>}
      {inForce.includes("dj") && hasDjRoles === false && <p className="mt-4 text-[15px] text-amber-300">{text({ en: "You have no DJ role yet. Until then only people who manage the server may do this.", de: "Du hast noch keine DJ-Rolle. Bis dahin dürfen das nur Leute, die den Server verwalten." })}</p>}
    </Block>
  )
}
