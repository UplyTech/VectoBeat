"use client"

import { Block, Empty, Switch, ViewHeader } from "./ui"
import { useMusicList } from "./use-music"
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

export function DjView({ guildId, readOnly }: { guildId: string; readOnly?: boolean }) {
  const text = useText()
  const language = useUiLanguage()
  const { value, setValue, run, error, loading } = useMusicList<Dj>(guildId, "dj")
  const toggle = async (id: string, on: boolean) => {
    if (!value) return
    const selected = on ? [...value.selected, id] : value.selected.filter((entry) => entry !== id)
    setValue({ ...value, selected })
    const answer = await run<Dj>("dj-set", { roles: selected })
    setValue(answer ?? value)
  }
  const ago = new Intl.RelativeTimeFormat(language, { numeric: "auto" })
  const since = (seconds: number) => {
    const minutes = Math.round((Date.now() / 1000 - seconds) / 60)
    return minutes < 60 ? ago.format(-minutes, "minute") : minutes < 1440 ? ago.format(-Math.round(minutes / 60), "hour") : ago.format(-Math.round(minutes / 1440), "day")
  }

  return (
    <>
      <ViewHeader
        title={text({ en: "DJ roles", de: "DJ-Rollen" })}
        intro={
          value?.selected.length === 0
            ? text({ en: "No DJ role is set, so everyone may skip, stop and sort.", de: "Es gibt keine DJ-Rolle. Also dürfen alle überspringen, stoppen und sortieren." })
            : text({ en: "Only these roles may stop and sort. Everyone else can still add songs. Who may skip is a setting of the queue.", de: "Nur diese Rollen dürfen stoppen und sortieren. Songs hinzufügen können weiterhin alle. Wer überspringen darf, stellst du bei der Warteschlange ein." })
        }
      />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Block title={text({ en: "Roles on your server", de: "Rollen auf deinem Server" })}>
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
