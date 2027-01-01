"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, CalendarPlus } from "lucide-react"
import { ScheduleExtras, type Board } from "./schedule-extras"
import { ScheduleForm } from "./schedule-form"
import { PlanLock, ViewHeader } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { blocksOf, minutesOf, nextStart, wallClock, type Entry } from "./week"
import { weekdays } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { WeekGrid } from "./schedule/week-grid"
import { WeekList } from "./schedule/week-list"

const browserZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Berlin"

export function ScheduleView({ guildId, unlocked }: { guildId: string; unlocked: boolean }) {
  const text = useText()
  const locale = useLocale()
  const { value: board, error, loading, reload } = useBot<Board>(guildId, "schedule-board", { enabled: unlocked, every: 60 })
  const { run, say } = useBotAction(guildId)
  const [draft, setDraft] = useState<Partial<Entry> | null>(null)
  const short = weekdays(locale, "short")
  const long = weekdays(locale, "long")
  const zone = board?.timezone ?? browserZone()
  const entries = useMemo(() => board?.entries ?? [], [board])
  const { evening, earlier } = useMemo(() => blocksOf(entries), [entries])
  const now = wallClock(new Date(), zone)
  const next = nextStart(entries, zone, new Date())
  const events = (board?.events.upcoming ?? [])
    .map((event) => ({ ...event, ...wallClock(new Date(event.start), zone), date: new Date(event.start) }))
    // The week shows one time each day. An event later than that is only in the list below.
    .filter((event) => event.date.getTime() - Date.now() < 7 * 86_400_000)

  const channelName = (id: string) => board?.voiceChannels.find((channel) => channel.id === id)?.name ?? text({ en: "deleted channel", de: "gelöschter Kanal" })
  const titled = (name: string) => name.charAt(0).toLocaleUpperCase(locale) + name.slice(1)
  const problems: Record<NonNullable<Entry["problem"]>, string> = {
    playlist_gone: text({ en: "The playlist no longer exists", de: "Die Playlist gibt es nicht mehr" }),
    channel_gone: text({ en: "The voice channel no longer exists", de: "Den Sprachkanal gibt es nicht mehr" }),
    reminder_gone: text({ en: "The bot may no longer write the reminder", de: "Der Bot darf die Erinnerung nicht mehr schreiben" }),
  }

  const open = (entry: Partial<Entry> = {}) =>
    setDraft({ days: [4], time: "20:00", playlist: board?.playlists[0], channelId: board?.voiceChannels[0]?.id, enabled: true, remind: null, ...entry })
  const store = (entry: Partial<Entry>) => run<Entry>("schedule-save", { ...entry, timezone: zone })
  const save = async (entry: Partial<Entry>) => {
    const before = entries.find((other) => other.id === entry.id)
    const saved = await store(entry)
    if (!saved) return false
    setDraft(null)
    void reload()
    say(text({ en: "Saved", de: "Gespeichert" }), async () => {
      await (before ? store(before) : run("schedule-delete", { id: saved.id }))
      await reload()
    })
    return true
  }
  const remove = async (entry: Entry) => {
    if ((await run("schedule-delete", { id: entry.id })) === null) return
    setDraft(null)
    void reload()
    say(text({ en: `“${titled(entry.playlist)}” is no longer planned`, de: `„${titled(entry.playlist)}“ ist nicht mehr geplant` }), async () => {
      await store(entry)
      await reload()
    })
  }

  // Begins with the words on the button, so that voice control finds it by them.
  const label = (entry: Entry) => {
    const shown = `${entry.time} ${titled(entry.playlist)} ${entry.enabled ? channelName(entry.channelId) : text({ en: "paused", de: "pausiert" })}`
    return text({ en: `${shown}, edit`, de: `${shown}, ändern` })
  }
  const night = board?.night.on ? minutesOf(board.night.from) : null
  const days = [0, 1, 2, 3, 4, 5, 6]

  return (
    <>
      <ViewHeader
        title={text({ en: "Schedule", de: "Zeitplan" })}
        intro={
          next
            ? text({
                en: `Next up: “${titled(next.entry.playlist)}” on ${long[(now.day + next.inDays) % 7]} at ${next.entry.time} in ${channelName(next.entry.channelId)}. The bot comes by itself.`,
                de: `Als Nächstes: „${titled(next.entry.playlist)}“ am ${long[(now.day + next.inDays) % 7]} um ${next.entry.time} Uhr in ${channelName(next.entry.channelId)}. Der Bot kommt von selbst.`,
              })
            : text({ en: "Pick a playlist and a time. The bot comes by itself and starts.", de: "Wähle Playlist und Uhrzeit. Der Bot kommt von selbst und legt los." })
        }
        actions={
          unlocked && board && (
            <button type="button" onClick={() => open()} className="btn btn-flow">
              <CalendarPlus size={18} /> {text({ en: "New entry", de: "Neuer Eintrag" })}
            </button>
          )
        }
      />
      {!unlocked ? (
        <PlanLock plan="pro">{text({ en: "The party list every Friday at eight, quieter music at night, and the bot comes along to your server events.", de: "Jeden Freitag um acht die Party-Playlist, nachts leiser, und zu euren Server-Events kommt der Bot von selbst mit." })}</PlanLock>
      ) : (
        <>
          {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
          {board && (
            <>
              {/* Computers: the week with its evening hours */}
              <WeekGrid {...{ days, now, long, earlier, setDraft, label, titled, open, night, events, evening, channelName }} />

              {/* Phones: day by day, beginning with today */}
              <WeekList {...{ entries, events, days, now, earlier, evening, long, setDraft, label, titled, channelName }} />

              {entries.some((entry) => entry.problem) && (
                <ul className="mt-4 space-y-1 text-amber-300">
                  {entries.map((entry) => entry.problem && (
                    <li key={entry.id} className="flex items-start gap-2">
                      <AlertTriangle aria-hidden size={18} className="mt-0.5 shrink-0" />
                      <span>
                        {text({ en: `${titled(entry.playlist)}, ${entry.days.map((day) => short[day]).join(", ")} at ${entry.time}: ${problems[entry.problem]}.`, de: `${titled(entry.playlist)}, ${entry.days.map((day) => short[day]).join(", ")} um ${entry.time} Uhr: ${problems[entry.problem]}.` })}{" "}
                        <button type="button" onClick={() => setDraft(entry)} className="font-semibold underline underline-offset-4">{text({ en: "Fix it", de: "Beheben" })}</button>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              <ScheduleExtras guildId={guildId} board={board} zone={zone} onChange={reload} />
            </>
          )}
          {loading && !board && <div className="h-[480px] rounded-xl border border-border bg-card" role="status" aria-label={text({ en: "Loading", de: "Wird geladen" })} />}
          {draft && board && <ScheduleForm key={draft.id ?? "new"} start={draft} board={board} zone={zone} titled={titled} onSave={save} onDelete={(entry) => void remove(entry)} onClose={() => setDraft(null)} />}
        </>
      )}
    </>
  )
}
