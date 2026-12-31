"use client"

import { useMemo, useState } from "react"
import { AlertTriangle, BellRing, CalendarPlus, PartyPopper, Plus } from "lucide-react"
import { ScheduleExtras, type Board } from "./schedule-extras"
import { ScheduleForm } from "./schedule-form"
import { Empty, PlanLock, ViewHeader } from "./ui"
import { useBot, useBotAction } from "./use-bot"
import { EVENING_FROM, EVENING_HOURS, blocksOf, minutesOf, nextStart, timeOf, wallClock, type Entry } from "./week"
import { weekdays } from "./when"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Height of an hour in the week. */
const HOUR = 62
const top = (minutes: number) => ((minutes - EVENING_FROM) / 60) * HOUR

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
              <div className="hidden rounded-xl border border-border bg-card lg:block">
                <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-border">
                  <span />
                  {days.map((day) => (
                    <span key={day} className={cn("border-l border-border/60 px-3 py-2.5 font-semibold", day === now.day ? "text-primary" : "text-foreground/75")}>
                      {long[day]}
                    </span>
                  ))}
                </div>
                {earlier.length > 0 && (
                  <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b border-border">
                    <span className="self-center px-1.5 text-center text-xs leading-tight text-foreground/60">{text({ en: "before 17:00", de: "vor 17 Uhr" })}</span>
                    {days.map((day) => (
                      <span key={day} className="grid min-w-0 content-start gap-1 border-l border-border/60 p-1.5">
                        {earlier.filter((block) => block.day === day).map(({ entry }) => (
                          <button key={entry.id} type="button" onClick={() => setDraft(entry)} aria-label={label(entry)} className={cn("flex min-w-0 items-baseline gap-1.5 rounded-md px-2 py-1.5 text-left text-sm", entry.enabled ? "bg-primary/20 hover:bg-primary/30" : "bg-foreground/6 text-foreground/60 hover:bg-foreground/10")}>
                            <span className="font-semibold tabular-nums">{entry.time}</span> <span className="truncate">{titled(entry.playlist)}</span>
                          </button>
                        ))}
                      </span>
                    ))}
                  </div>
                )}
                <div className="relative grid grid-cols-[52px_repeat(7,minmax(0,1fr))]" style={{ height: EVENING_HOURS.length * HOUR }}>
                  <div aria-hidden>
                    {EVENING_HOURS.map((hour) => (
                      <span key={hour} className="block px-2 pt-1 text-right text-sm tabular-nums text-foreground/60" style={{ height: HOUR }}>{hour}:00</span>
                    ))}
                  </div>
                  {days.map((day) => (
                    <div key={day} className="relative border-l border-border/60">
                      {EVENING_HOURS.map((hour) => (
                        <button key={hour} type="button" tabIndex={-1} onClick={() => open({ days: [day], time: `${hour}:00` })} aria-label={text({ en: `New entry on ${long[day]} at ${hour}:00`, de: `Neuer Eintrag am ${long[day]} um ${hour} Uhr` })} className="group flex w-full items-center justify-center border-t border-border/40 text-primary first:border-t-0 hover:bg-foreground/5" style={{ height: HOUR }}>
                          <Plus size={18} className="opacity-0 group-hover:opacity-100" />
                        </button>
                      ))}
                      {night !== null && night > EVENING_FROM && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#8f5bff]/12" style={{ top: top(night) }} />}
                      {events.filter((event) => event.day === day && event.minutes >= EVENING_FROM).map((event) => (
                        <span key={event.id} className="absolute inset-x-1 z-10 flex min-h-11 flex-col rounded-md border border-[#a874ff] bg-[#241738] px-2 py-1 text-sm" style={{ top: Math.min(top(event.minutes), EVENING_HOURS.length * HOUR - 46) }}>
                          <span className="flex items-center gap-1.5 font-semibold tabular-nums"><PartyPopper aria-hidden size={13} className="shrink-0 text-[#c9a7ff]" /> {timeOf(event.minutes)}</span>
                          <span className="truncate">{event.name}</span>
                        </span>
                      ))}
                      {evening.filter((block) => block.day === day).map(({ entry, from, to, lane, lanes }) => (
                        <button
                          key={entry.id}
                          type="button"
                          onClick={() => setDraft(entry)}
                          aria-label={label(entry)}
                          className={cn("absolute z-10 flex flex-col overflow-hidden rounded-md px-2 py-1 text-left text-sm leading-tight", entry.enabled ? "bg-primary text-primary-foreground hover:brightness-110" : "border border-foreground/25 bg-[#1f1b24] text-foreground/65 hover:text-foreground")}
                          style={{ top: top(from) + 1, height: ((to - from) / 60) * HOUR - 2, left: `calc(${(lane / lanes) * 100}% + 3px)`, width: `calc(${100 / lanes}% - 6px)` }}
                        >
                          <span className="flex items-center gap-1.5 font-bold tabular-nums">
                            {entry.time} {entry.problem ? <AlertTriangle aria-hidden size={14} /> : entry.remind && <BellRing aria-hidden size={13} />}
                          </span>{" "}
                          <span className="truncate font-semibold">{titled(entry.playlist)}</span>{" "}
                          {to - from >= 60 && <span className="truncate">{entry.enabled ? channelName(entry.channelId) : text({ en: "paused", de: "pausiert" })}</span>}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              {/* Phones: day by day, beginning with today */}
              <div className="lg:hidden">
                {entries.length === 0 && events.length === 0 && (
                  <Empty title={text({ en: "Nothing planned", de: "Nichts geplant" })}>{text({ en: "Your first entry could be the next evening you meet anyway.", de: "Dein erster Eintrag könnte der nächste Abend sein, an dem ihr euch sowieso trefft." })}</Empty>
                )}
                {days.map((offset) => {
                  const day = (now.day + offset) % 7
                  const list = [...earlier, ...evening].filter((block) => block.day === day).map(({ entry }) => entry)
                  const visits = events.filter((event) => event.day === day)
                  if (!list.length && !visits.length) return null
                  return (
                    <section key={day} className="mb-5">
                      <h2 className="mb-1.5 font-sans text-lg font-semibold tracking-normal">{offset === 0 ? text({ en: "Today", de: "Heute" }) : offset === 1 ? text({ en: "Tomorrow", de: "Morgen" }) : long[day]}</h2>
                      <ul className="border-t border-border">
                        {list.map((entry) => (
                          <li key={entry.id}>
                            <button type="button" onClick={() => setDraft(entry)} aria-label={label(entry)} className={cn("flex w-full items-center gap-4 border-b border-border/70 py-3 text-left", !entry.enabled && "text-foreground/60")}>
                              <span className={cn("w-20 shrink-0 font-display text-2xl font-extrabold tabular-nums", entry.enabled && "text-primary")}>{entry.time}</span>{" "}
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-lg font-semibold">{titled(entry.playlist)}</span>{" "}
                                <span className="block truncate text-foreground/65">{entry.enabled ? channelName(entry.channelId) : text({ en: "paused", de: "pausiert" })}</span>
                              </span>
                              {entry.remind && <BellRing aria-hidden size={18} className="shrink-0 text-foreground/60" />}
                            </button>
                          </li>
                        ))}
                        {visits.map((event) => (
                          <li key={event.id} className="flex items-center gap-4 border-b border-border/70 py-3">
                            <span className="w-20 shrink-0 font-display text-2xl font-extrabold tabular-nums text-[#c9a7ff]">{timeOf(event.minutes)}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-lg font-semibold">{event.name}</span>
                              <span className="block text-foreground/65">{text({ en: "Event of your server", de: "Event eures Servers" })}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
                })}
              </div>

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
