"use client"

import { useState } from "react"
import { Trash2 } from "lucide-react"
import type { Board } from "./schedule-extras"
import { Sheet } from "./sheet"
import { Switch } from "./ui"
import type { Entry } from "./week"
import { weekdays } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const REMINDERS = [5, 10, 15, 30, 60, 120]

export function ScheduleForm({ start, board, zone, titled, onSave, onDelete, onClose }: { start: Partial<Entry>; board: Board; zone: string; titled: (_name: string) => string; onSave: (_entry: Partial<Entry>) => Promise<boolean>; onDelete: (_entry: Entry) => void; onClose: () => void }) {
  const text = useText()
  const locale = useLocale()
  const [draft, setDraft] = useState(start)
  const [busy, setBusy] = useState(false)
  const names = weekdays(locale, "short")
  const longNames = weekdays(locale, "long")
  const set = (change: Partial<Entry>) => setDraft((old) => ({ ...old, ...change }))
  const days = draft.days ?? []
  // A choice that is gone stays empty, so that nobody saves it by mistake.
  const playlist = board.playlists.includes((draft.playlist ?? "").toLowerCase()) ? draft.playlist?.toLowerCase() : ""
  const channel = board.voiceChannels.some((entry) => entry.id === draft.channelId) ? draft.channelId : ""
  const reminder = board.textChannels.some((entry) => entry.id === draft.remind?.channelId) ? draft.remind?.channelId : ""
  const minutes = (count: number) =>
    count % 60 === 0 ? text({ en: count === 60 ? "1 hour before" : `${count / 60} hours before`, de: count === 60 ? "1 Stunde vorher" : `${count / 60} Stunden vorher` }) : text({ en: `${count} minutes before`, de: `${count} Minuten vorher` })

  if (!board.playlists.length) {
    return (
      <Sheet title={text({ en: "New entry", de: "Neuer Eintrag" })} onClose={onClose}>
        <p className="text-lg text-foreground/80">{text({ en: "The schedule plays saved playlists, and there is none yet. Create one under “Playlists”, then it appears here.", de: "Der Zeitplan spielt gespeicherte Playlists, und es gibt noch keine. Leg unter „Playlists“ eine an, dann erscheint sie hier." })}</p>
      </Sheet>
    )
  }
  return (
    <Sheet title={start.id ? text({ en: "Edit entry", de: "Eintrag ändern" }) : text({ en: "New entry", de: "Neuer Eintrag" })} onClose={onClose}>
      <form
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault()
          setBusy(true)
          void onSave(draft).finally(() => setBusy(false))
        }}
      >
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="grid gap-1.5 font-medium">
            {text({ en: "Playlist", de: "Playlist" })}
            <select required value={playlist} onChange={(event) => set({ playlist: event.target.value })} className="field">
              <option value="" disabled>{text({ en: "Please choose", de: "Bitte wählen" })}</option>
              {board.playlists.map((name) => (
                <option key={name} value={name}>{titled(name)}</option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 font-medium">
            {text({ en: "Voice channel", de: "Sprachkanal" })}
            <select required value={channel} onChange={(event) => set({ channelId: event.target.value })} className="field">
              <option value="" disabled>{text({ en: "Please choose", de: "Bitte wählen" })}</option>
              {board.voiceChannels.map((entry) => (
                <option key={entry.id} value={entry.id}>{entry.name}</option>
              ))}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className="mb-1.5 font-medium">{text({ en: "Every", de: "Jeden" })}</legend>
          <div className="grid grid-cols-7 gap-1.5">
            {names.map((name, day) => {
              const on = days.includes(day)
              return (
                <button key={day} type="button" aria-pressed={on} aria-label={longNames[day]} onClick={() => set({ days: on ? days.filter((entry) => entry !== day) : [...days, day].sort() })} className={cn("min-h-11 rounded-lg border font-semibold", on ? "border-primary bg-primary text-primary-foreground" : "border-border text-foreground/75 hover:border-foreground/40")}>
                  {name}
                </button>
              )
            })}
          </div>
        </fieldset>
        <label className="grid gap-1.5 font-medium">
          {text({ en: "At", de: "Um" })}
          <span className="flex flex-wrap items-center gap-3">
            <input type="time" required value={draft.time ?? ""} onChange={(event) => set({ time: event.target.value })} className="field w-36" />
            <span className="font-normal text-foreground/65">{text({ en: `Time in ${zone.replace(/_/g, " ")}`, de: `Uhrzeit in ${zone.replace(/_/g, " ")}` })}</span>
          </span>
        </label>
        <div className="border-t border-border pt-4">
          <span className="flex items-center justify-between gap-4">
            <span className="font-medium">{text({ en: "Remind people in a text channel", de: "In einem Textkanal daran erinnern" })}</span>
            <Switch checked={Boolean(draft.remind)} disabled={!board.textChannels.length} onChange={(on) => set({ remind: on ? { minutes: 15, channelId: board.textChannels[0].id } : null })} label={text({ en: "Remind people in a text channel", de: "In einem Textkanal daran erinnern" })} />
          </span>
          {!board.textChannels.length && <p className="mt-1 text-foreground/65">{text({ en: "The bot may not write in any text channel. Give it “Send Messages” first.", de: "Der Bot darf in keinem Textkanal schreiben. Gib ihm zuerst „Nachrichten senden“." })}</p>}
          {draft.remind && (
            <span className="mt-3 grid gap-3 sm:grid-cols-2">
              <select aria-label={text({ en: "How long before", de: "Wie lange vorher" })} value={draft.remind.minutes} onChange={(event) => set({ remind: { ...draft.remind!, minutes: Number(event.target.value) } })} className="field">
                {[...new Set([...REMINDERS, draft.remind.minutes])].sort((a, b) => a - b).map((count) => (
                  <option key={count} value={count}>{minutes(count)}</option>
                ))}
              </select>
              <select required aria-label={text({ en: "Text channel", de: "Textkanal" })} value={reminder} onChange={(event) => set({ remind: { ...draft.remind!, channelId: event.target.value } })} className="field">
                <option value="" disabled>{text({ en: "Please choose", de: "Bitte wählen" })}</option>
                {board.textChannels.map((entry) => (
                  <option key={entry.id} value={entry.id}># {entry.name}</option>
                ))}
              </select>
            </span>
          )}
        </div>
        {start.id && (
          <span className="flex items-center justify-between gap-4 border-t border-border pt-4">
            <span className="font-medium">{text({ en: "Active", de: "Aktiv" })}</span>
            <Switch checked={draft.enabled !== false} onChange={(enabled) => set({ enabled })} label={text({ en: "Active", de: "Aktiv" })} />
          </span>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="submit" disabled={busy || !playlist || !channel || !days.length || (Boolean(draft.remind) && !reminder)} className="btn btn-flow disabled:opacity-50">
            {text({ en: "Save", de: "Speichern" })}
          </button>
          <button type="button" onClick={onClose} className="btn btn-quiet">{text({ en: "Cancel", de: "Abbrechen" })}</button>
          {start.id && (
            <button type="button" onClick={() => onDelete(start as Entry)} className="btn btn-quiet ml-auto hover:text-red-400">
              <Trash2 size={17} /> {text({ en: "Delete", de: "Löschen" })}
            </button>
          )}
        </div>
      </form>
    </Sheet>
  )
}
