"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import type { EventLine, MonthServer } from "@/lib/community/events"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

/** Only for the team: announce and cancel evenings, choose the server of the month. */
export function EventDesk({ events, candidates }: { events: EventLine[]; candidates: MonthServer[] }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [kind, setKind] = useState("quiz")
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)

  const send = async (data: Record<string, unknown>, done: string) => {
    setNote(null)
    try {
      await ask("/api/community/events", { method: "PUT", data })
      setNote({ good: true, words: done })
      router.refresh()
      return true
    } catch (error) {
      setNote({ good: false, words: problem(error) })
      return false
    }
  }
  const announce = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = Object.fromEntries(new FormData(form))
    // The field holds the time on the own clock.
    const startsAt = new Date(String(data.startsAt)).toISOString()
    if (await send({ ...data, startsAt }, text({ en: "Announced. The bot posts it on Discord within a minute.", de: "Angekündigt. Der Bot schreibt es in der nächsten Minute auf Discord." }))) form.reset()
  }

  return (
    <div className="panel grid gap-x-14 gap-y-10 p-6 sm:p-10 lg:grid-cols-2">
      <form onSubmit={(event) => void announce(event)} className="grid gap-4">
        <h2 className="text-2xl font-extrabold">{text({ en: "Announce an evening, only for the team", de: "Abend ankündigen, nur fürs Team" })}</h2>
        <label className="grid gap-1.5 font-medium">{text({ en: "What is it?", de: "Was wird es?" })}<select name="kind" value={kind} onChange={(event) => setKind(event.target.value)} className="field"><option value="quiz">{text({ en: "Quiz evening", de: "Quizabend" })}</option><option value="party">{text({ en: "Listening party", de: "Hörparty" })}</option></select></label>
        <label className="grid gap-1.5 font-medium">{text({ en: "Title", de: "Titel" })}<input name="title" required minLength={3} maxLength={120} className="field" /></label>
        <label className="grid gap-1.5 font-medium">{text({ en: "Start, on your clock", de: "Beginn, nach deiner Uhr" })}<input name="startsAt" type="datetime-local" required className="field" /></label>
        {kind === "party" && <label className="grid gap-1.5 font-medium">{text({ en: "Link to the playlist", de: "Link zur Playlist" })}<input name="url" type="url" required maxLength={300} className="field" /></label>}
        <label className="grid gap-1.5 font-medium">{text({ en: "A few words", de: "Ein paar Worte" })}<textarea name="body" rows={3} maxLength={1000} className="field" /></label>
        <button type="submit" className="btn btn-flow justify-self-start">{text({ en: "Announce", de: "Ankündigen" })}</button>
        {note && <p role="status" className={note.good ? "text-foreground/80" : "text-amber-300"}>{note.words}</p>}
      </form>
      <div className="space-y-10">
        {events.length > 0 && (
          <section>
            <h2 className="text-2xl font-extrabold">{text({ en: "Cancel", de: "Absagen" })}</h2>
            <ul className="mt-3">{events.map((event) => <li key={event.id} className="flex items-center justify-between gap-4 border-t border-border py-2">{event.title}<button type="button" onClick={() => void send({ step: "cancel", eventId: event.id }, text({ en: "Cancelled.", de: "Abgesagt." }))} className="btn btn-sm btn-line">{text({ en: "Cancel it", de: "Absagen" })}</button></li>)}</ul>
          </section>
        )}
        <section>
          <h2 className="text-2xl font-extrabold">{text({ en: "Server of this month", de: "Server dieses Monats" })}</h2>
          {candidates.length === 0 && <p className="mt-3 text-foreground/75">{text({ en: "No server has signed up.", de: "Es hat sich kein Server gemeldet." })}</p>}
          <ul className="mt-3">{candidates.map((server) => <li key={server.guildId} className="flex items-start justify-between gap-4 border-t border-border py-3"><span><strong className="font-semibold">{server.name}</strong><span className="block text-foreground/75">{server.about}</span></span><button type="button" onClick={() => void send({ step: "server", server: server.guildId }, text({ en: "Chosen.", de: "Ausgewählt." }))} className="btn btn-sm btn-line">{text({ en: "Choose", de: "Auswählen" })}</button></li>)}</ul>
        </section>
      </div>
    </div>
  )
}
