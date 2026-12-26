"use client"

import { FeatureSettings } from "./feature-settings"
import { RightsSettings } from "./rights-settings"
import { Block, Empty, Switch, ViewHeader } from "./ui"
import { useUndo } from "./undo"
import { useMusicList } from "./use-music"
import type { ServerSettingsState } from "./use-server-settings"
import { CopyLink } from "./copy-link"
import type { MembershipTier } from "@/lib/memberships"
import { useText, useUiLanguage } from "@/lib/ui-language"

type Dj = {
  selected: string[]
  roles: Array<{ id: string; name: string; colour: string; members: number }>
  log: Array<{ action: string; user: string | null; ts: number; details?: string }>
}
const ACTIONS: Record<string, { en: string; de: string }> = {
  skip: { en: "skipped a song", de: "hat einen Song übersprungen" },
  stop: { en: "stopped the music", de: "hat die Musik gestoppt" },
  clear: { en: "emptied the queue", de: "hat die Warteschlange geleert" },
  remove: { en: "removed a song", de: "hat einen Song entfernt" },
  move: { en: "moved a song", de: "hat einen Song verschoben" },
  shuffle: { en: "shuffled the queue", de: "hat die Warteschlange gemischt" },
  "playlist-load": { en: "loaded a playlist", de: "hat eine Playlist geladen" },
}

/** Who may do what: rules, DJ roles, the page for members and what DJs did. The team sees roles and log only. */
export function RightsView({ guildId, tier, state }: { guildId: string; tier: MembershipTier; state: ServerSettingsState | null }) {
  const text = useText()
  const { say } = useUndo()
  const readOnly = !state
  const language = useUiLanguage()
  const { value, setValue, run, error, loading } = useMusicList<Dj>(guildId, "dj")
  const choose = async (selected: string[], undoable: boolean) => {
    if (!value) return
    const before = value.selected
    setValue({ ...value, selected })
    const answer = await run<Dj>("dj-set", { roles: selected })
    setValue(answer ?? { ...value, selected: before })
    if (answer) say(undoable ? text({ en: "Saved.", de: "Gespeichert." }) : text({ en: "Back to how it was.", de: "Wieder wie vorher." }), undoable ? () => choose(before, false) : undefined)
  }
  const toggle = (id: string, on: boolean) => value && choose(on ? [...value.selected, id] : value.selected.filter((entry) => entry !== id), true)
  const ago = new Intl.RelativeTimeFormat(language, { numeric: "auto" })
  const since = (seconds: number) => {
    const minutes = Math.round((Date.now() / 1000 - seconds) / 60)
    return minutes < 60 ? ago.format(-minutes, "minute") : minutes < 1440 ? ago.format(-Math.round(minutes / 60), "hour") : ago.format(-Math.round(minutes / 1440), "day")
  }

  return (
    <>
      <ViewHeader
        title={text({ en: "Rights and DJs", de: "Rechte und DJs" })}
        intro={readOnly ? text({ en: "Which roles are DJs, and what they did.", de: "Welche Rollen DJs sind und was sie getan haben." }) : text({ en: "Who may add, skip and sort songs, in Discord and on the page for members.", de: "Wer Songs hinzufügen, überspringen und sortieren darf, in Discord und auf der Seite für Mitglieder." })}
      />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      {state && (
        <div className="mb-5 grid items-start gap-5 xl:grid-cols-2">
          {state.loading ? <FeatureSettings groups={[]} loading settings={state.settings} tier={tier} onChange={state.change} /> : <RightsSettings settings={state.settings} hasDjRoles={Boolean(value?.selected.length)} onChange={state.change} />}
          <FeatureSettings
            groups={["members"]}
            loading={state.loading}
            settings={state.settings}
            tier={tier}
            onChange={state.change}
            extra={{
              members:
                state.settings.memberAccess === "none" ? null : (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4">
                    <p className="min-w-0 flex-1 basis-56 text-[15px] text-foreground/65">{text({ en: "Pin this link in your Discord server.", de: "Pinne diesen Link auf deinem Discord-Server an." })}</p>
                    <CopyLink path={`/s/${guildId}`} label={text({ en: "Copy link", de: "Link kopieren" })} />
                  </div>
                ),
            }}
          />
        </div>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Block title={text({ en: "DJ roles", de: "DJ-Rollen" })} note={text({ en: "A DJ may skip, stop, sort and empty the queue without a vote.", de: "Ein DJ darf überspringen, stoppen, sortieren und leeren, ohne Abstimmung." })}>
          {!loading && value?.roles.length === 0 && <Empty title={text({ en: "No roles yet", de: "Noch keine Rollen" })}>{text({ en: "Create one in Discord under Server settings, Roles.", de: "Leg in Discord unter Servereinstellungen, Rollen eine an." })}</Empty>}
          <ul>
            {value?.roles.map((role) => (
              <li key={role.id} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-0">
                <span className="size-3.5 shrink-0 rounded-full" style={{ background: role.colour === "#000000" ? "#99aab5" : role.colour }} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{role.name}</span>
                  <span className="text-sm text-foreground/60">{role.members === 1 ? text({ en: "1 person", de: "1 Person" }) : text({ en: `${role.members} people`, de: `${role.members} Personen` })}</span>
                </span>
                <Switch checked={value.selected.includes(role.id)} disabled={readOnly} onChange={(on) => void toggle(role.id, on)} label={text({ en: `${role.name} is a DJ role`, de: `${role.name} ist DJ-Rolle` })} />
              </li>
            ))}
          </ul>
        </Block>
        <Block title={text({ en: "Who did what", de: "Wer was getan hat" })}>
          {!loading && !value?.log.length && <Empty title={text({ en: "No actions yet", de: "Noch keine Aktionen" })} />}
          <ul>
            {value?.log.map((entry, i) => (
              <li key={`${entry.ts}-${i}`} className="flex flex-wrap justify-between gap-x-4 border-b border-border/70 py-2.5 last:border-0">
                <span>
                  <span className="font-semibold">{entry.user ?? text({ en: "Former member", de: "Früheres Mitglied" })}</span> {ACTIONS[entry.action] ? text(ACTIONS[entry.action]) : entry.action}
                </span>
                <span className="text-foreground/55" suppressHydrationWarning>
                  {since(entry.ts)}
                </span>
              </li>
            ))}
          </ul>
        </Block>
      </div>
    </>
  )
}
