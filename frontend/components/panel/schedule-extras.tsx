"use client"

import { useEffect, useId, useState, type CSSProperties } from "react"
import { Switch } from "./ui"
import { useBotAction } from "./use-bot"
import type { Entry } from "./week"
import { useLocale, useText } from "@/lib/ui-language"

type Night = { on: boolean; from: string; to: string; volume: number }
type Events = { on: boolean; playlist: string | null }
export type Board = {
  entries: Entry[]
  timezone: string | null
  night: Night
  events: Events & { upcoming: Array<{ id: string; name: string; start: string; end: string | null; channelId: string }> }
  playlists: string[]
  voiceChannels: Array<{ id: string; name: string }>
  textChannels: Array<{ id: string; name: string }>
}

/** Time zone, night and server events. Each change is saved at once and can be taken back. */
export function ScheduleExtras({ guildId, board, zone, onChange }: { guildId: string; board: Board; zone: string; onChange: () => Promise<void> }) {
  const text = useText()
  const locale = useLocale()
  const id = useId()
  const { run, say } = useBotAction(guildId)
  const [night, setNight] = useState(board.night)
  const storedNight = JSON.stringify(board.night)
  useEffect(() => setNight(JSON.parse(storedNight) as Night), [storedNight])
  const zones = [...new Set([zone, ...Intl.supportedValuesOf("timeZone")])].sort()
  const events: Events = { on: board.events.on, playlist: board.events.playlist }

  const save = async (change: { timezone?: string; night?: Night; events?: Events }, before: typeof change) => {
    if (!(await run("schedule-options", change))) return setNight(board.night)
    await onChange()
    say(text({ en: "Saved", de: "Gespeichert" }), async () => {
      await run("schedule-options", before)
      await onChange()
    })
  }
  const saveNight = (next: Night) => {
    setNight(next)
    // An empty time field is somebody still typing.
    if (next.from && next.to && JSON.stringify(next) !== storedNight) void save({ night: next }, { night: board.night })
  }
  const saveEvents = (next: Events) => void save({ events: next }, { events })

  return (
    <div className="mt-6">
      <label className="flex flex-wrap items-center gap-x-3 gap-y-2 text-foreground/70">
        {text({ en: "All times are in the time zone", de: "Alle Uhrzeiten gelten in der Zeitzone" })}
        <select value={zone} onChange={(event) => void save({ timezone: event.target.value }, { timezone: zone })} className="field w-auto max-w-full text-foreground">
          {zones.map((name) => (
            <option key={name} value={name}>{name.replace(/_/g, " ")}</option>
          ))}
        </select>
      </label>
      <div className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
        <section aria-labelledby={`${id}-night`}>
          <div className="flex items-center justify-between gap-4">
            <h2 id={`${id}-night`} className="font-sans text-xl font-semibold tracking-normal">{text({ en: "Quieter at night", de: "Nachts leiser" })}</h2>
            <Switch checked={night.on} onChange={(on) => saveNight({ ...night, on })} label={text({ en: "Quieter at night", de: "Nachts leiser" })} />
          </div>
          <p className="mt-1 text-foreground/65">{text({ en: "The bot turns the music down and back up in the morning. If somebody changes the volume at night, it stays like that.", de: "Der Bot dreht die Musik leiser und am Morgen wieder auf. Stellt jemand nachts die Lautstärke um, bleibt es dabei." })}</p>
          {night.on && (
            <div className="mt-4 grid grid-cols-2 gap-4">
              <label className="grid gap-1.5 font-medium">
                {text({ en: "From", de: "Von" })}
                <input type="time" value={night.from} onChange={(event) => setNight({ ...night, from: event.target.value })} onBlur={() => saveNight(night)} className="field" />
              </label>
              <label className="grid gap-1.5 font-medium">
                {text({ en: "Until", de: "Bis" })}
                <input type="time" value={night.to} onChange={(event) => setNight({ ...night, to: event.target.value })} onBlur={() => saveNight(night)} className="field" />
              </label>
              <label className="col-span-2 grid gap-1.5 font-medium">
                <span className="flex justify-between">{text({ en: "Volume", de: "Lautstärke" })} <span className="tabular-nums">{night.volume}%</span></span>
                <input type="range" min={5} max={100} step={5} value={night.volume} onChange={(event) => setNight({ ...night, volume: Number(event.target.value) })} onPointerUp={() => saveNight(night)} onKeyUp={() => saveNight(night)} className="slider w-full" style={{ "--fill": `${night.volume}%` } as CSSProperties} />
              </label>
            </div>
          )}
        </section>
        <section aria-labelledby={`${id}-events`}>
          <div className="flex items-center justify-between gap-4">
            <h2 id={`${id}-events`} className="font-sans text-xl font-semibold tracking-normal">{text({ en: "Come along to server events", de: "Zu Server-Events mitkommen" })}</h2>
            <Switch checked={events.on} onChange={(on) => saveEvents({ ...events, on })} label={text({ en: "Come along to server events", de: "Zu Server-Events mitkommen" })} />
          </div>
          <p className="mt-1 text-foreground/65">{text({ en: "When an event you planned in Discord begins in a voice channel, the bot joins it.", de: "Beginnt ein Event, das ihr in Discord in einem Sprachkanal geplant habt, kommt der Bot dazu." })}</p>
          {events.on && (
            <label className="mt-4 grid gap-1.5 font-medium">
              {text({ en: "And plays", de: "Und spielt" })}
              <select value={events.playlist?.toLowerCase() ?? ""} onChange={(event) => saveEvents({ ...events, playlist: event.target.value || null })} className="field">
                <option value="">{text({ en: "nothing until somebody adds a song", de: "nichts, bis jemand einen Song hinzufügt" })}</option>
                {board.playlists.map((name) => (
                  <option key={name} value={name}>{name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)}</option>
                ))}
              </select>
            </label>
          )}
          {board.events.upcoming.length > 0 ? (
            <ul className="mt-4 space-y-1.5">
              {board.events.upcoming.map((event) => (
                <li key={event.id} className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-semibold">{event.name}</span>
                  <span className="text-foreground/65">{new Date(event.start).toLocaleString(locale, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: zone })}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-foreground/65">{text({ en: "Nothing is planned in Discord right now.", de: "In Discord ist gerade nichts geplant." })}</p>
          )}
        </section>
      </div>
    </div>
  )
}
