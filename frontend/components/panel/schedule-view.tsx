"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { CalendarClock, Pencil, Trash2 } from "lucide-react"
import { Block, Empty, PlanLock, Switch, ViewHeader } from "./ui"
import { useMusicList, type PlayerState } from "./use-music"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Entry = { id: string; playlist: string; days: number[]; time: string; timezone: string; channelId: string; enabled: boolean }

export function ScheduleView({ guildId, unlocked }: { guildId: string; unlocked: boolean }) {
  const text = useText()
  const locale = useLocale()
  const { value, loading, reload, run, error } = useMusicList<Entry[]>(guildId, "schedule", unlocked)
  const { value: playlists } = useMusicList<Array<{ name: string }>>(guildId, "playlists", unlocked)
  const { value: state } = useMusicList<PlayerState>(guildId, "state", unlocked)
  const [draft, setDraft] = useState<Partial<Entry> | null>(null)
  const weekdays = (weekday: "short" | "long") => Array.from({ length: 7 }, (_, day) => new Date(Date.UTC(2024, 0, 1 + day)).toLocaleDateString(locale, { weekday, timeZone: "UTC" }))
  const names = weekdays("short")
  const longNames = weekdays("long")
  // The form takes the focus when it opens and hands it back when it is gone.
  const first = useRef<HTMLSelectElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const editing = draft !== null
  useEffect(() => {
    if (editing) first.current?.focus()
    else if (wasOpen.current) opener.current?.focus()
    wasOpen.current = editing
  }, [editing])
  const channelName = (id: string) => state?.channels.find((channel) => channel.id === id)?.name ?? text({ en: "deleted channel", de: "gelöschter Kanal" })

  const open = (entry?: Entry) =>
    setDraft(entry ?? { days: [4], time: "20:00", playlist: playlists?.[0]?.name, channelId: state?.channels[0]?.id, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin", enabled: true })
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (await run("schedule-save", draft ?? {})) {
      setDraft(null)
      void reload()
    }
  }

  return (
    <>
      <ViewHeader
        title={text({ en: "Schedule", de: "Zeitplan" })}
        intro={text({ en: "Pick a playlist and a time. The bot joins on its own and starts.", de: "Wähle Playlist und Uhrzeit. Der Bot kommt von selbst und legt los." })}
        actions={
          unlocked &&
          !draft && (
            <button ref={opener} type="button" onClick={() => open()} className="btn btn-flow">
              <CalendarClock size={18} /> {text({ en: "New entry", de: "Neuer Eintrag" })}
            </button>
          )
        }
      />
      {!unlocked ? (
        <PlanLock plan="pro">{text({ en: "Quiet music every morning at nine, the party list every Friday at eight. Without anyone having to think of it.", de: "Jeden Morgen um neun ruhige Musik, jeden Freitag um acht die Party-Playlist. Ohne dass jemand daran denken muss." })}</PlanLock>
      ) : (
        <>
          {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
          {draft && (
            <Block className="mb-5" title={draft.id ? text({ en: "Edit entry", de: "Eintrag ändern" }) : text({ en: "New entry", de: "Neuer Eintrag" })}>
              <form onSubmit={(event) => void save(event)} className="grid gap-5 sm:grid-cols-2">
                <label className="grid gap-1.5 font-medium">
                  {text({ en: "Playlist", de: "Playlist" })}
                  <select ref={first} required value={draft.playlist ?? ""} onChange={(event) => setDraft({ ...draft, playlist: event.target.value })} className="field">
                    {(playlists ?? []).map((playlist) => (
                      <option key={playlist.name}>{playlist.name}</option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 font-medium">
                  {text({ en: "Voice channel", de: "Sprachkanal" })}
                  <select required value={draft.channelId ?? ""} onChange={(event) => setDraft({ ...draft, channelId: event.target.value })} className="field">
                    {(state?.channels ?? []).map((channel) => (
                      <option key={channel.id} value={channel.id}>
                        {channel.name}
                      </option>
                    ))}
                  </select>
                </label>
                <fieldset>
                  <legend className="mb-1.5 font-medium">{text({ en: "Days", de: "Tage" })}</legend>
                  <div className="flex flex-wrap gap-1.5">
                    {names.map((name, day) => {
                      const on = draft.days?.includes(day) ?? false
                      return (
                        <button key={day} type="button" aria-pressed={on} aria-label={longNames[day]} onClick={() => setDraft({ ...draft, days: on ? draft.days?.filter((entry) => entry !== day) : [...(draft.days ?? []), day] })} className={cn("min-h-11 min-w-11 rounded-lg border px-2 font-semibold", on ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground/70")}>
                          {name}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
                <label className="grid content-start gap-1.5 font-medium">
                  {text({ en: "Time", de: "Uhrzeit" })}
                  <input type="time" required value={draft.time ?? ""} onChange={(event) => setDraft({ ...draft, time: event.target.value })} className="field" />
                  <span className="text-sm font-normal text-foreground/55">{draft.timezone}</span>
                </label>
                <div className="flex flex-wrap gap-2.5 sm:col-span-2">
                  <button type="submit" disabled={!draft.playlist || !draft.days?.length} className="btn btn-flow disabled:opacity-50">
                    {text({ en: "Save", de: "Speichern" })}
                  </button>
                  <button type="button" onClick={() => setDraft(null)} className="btn btn-line">
                    {text({ en: "Cancel", de: "Abbrechen" })}
                  </button>
                  {playlists?.length === 0 && <p className="self-center text-foreground/65">{text({ en: "Save a playlist first.", de: "Speichere zuerst eine Playlist." })}</p>}
                </div>
              </form>
            </Block>
          )}
          {!loading && value?.length === 0 && !draft && <Empty title={text({ en: "Nothing planned", de: "Nichts geplant" })}>{text({ en: "Your first entry could be the next evening you meet anyway.", de: "Dein erster Eintrag könnte der nächste Abend sein, an dem ihr euch sowieso trefft." })}</Empty>}
          <ul className="space-y-3">
            {(value ?? []).map((entry) => (
              <li key={entry.id} className={cn("flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-border bg-card p-4 sm:p-5", !entry.enabled && "opacity-85")}>
                <span className="font-display text-3xl font-extrabold tabular-nums text-primary">{entry.time}</span>
                <span className="min-w-0 flex-1 basis-52">
                  <span className="block truncate text-xl font-semibold">{entry.playlist}</span>
                  <span className="block text-foreground/65">
                    {entry.days.map((day) => names[day]).join(", ")} · {channelName(entry.channelId)}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <button type="button" onClick={() => open(entry)} aria-label={text({ en: `Edit ${entry.playlist}, ${entry.time}`, de: `${entry.playlist}, ${entry.time} ändern` })} className="p-2.5 text-foreground/65 hover:text-foreground">
                    <Pencil size={18} />
                  </button>
                  <button type="button" onClick={() => void run("schedule-delete", { id: entry.id }).then(reload)} aria-label={text({ en: `Delete ${entry.playlist}, ${entry.time}`, de: `${entry.playlist}, ${entry.time} löschen` })} className="p-2.5 text-foreground/65 hover:text-red-400">
                    <Trash2 size={18} />
                  </button>
                  <Switch checked={entry.enabled} onChange={(enabled) => void run("schedule-save", { ...entry, enabled }).then(reload)} label={text({ en: `${entry.playlist} active`, de: `${entry.playlist} aktiv` })} />
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
