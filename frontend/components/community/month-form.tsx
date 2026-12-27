"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import type { MonthServer } from "@/lib/community/events"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

/** Consent of a server to be shown as server of the month, and the way back. */
export function MonthForm({ guilds, own }: { guilds: Array<{ id: string; name: string }>; own: MonthServer[] }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [guildId, setGuildId] = useState(own[0]?.guildId ?? guilds[0].id)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const signed = own.find((entry) => entry.guildId === guildId)

  const send = async (data: Record<string, unknown>, done: string) => {
    setBusy(true)
    setNote(null)
    try {
      await ask("/api/community/servers", { method: "POST", data: { step: "month", guildId, ...data } })
      setNote({ good: true, words: done })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void send({ ...Object.fromEntries(new FormData(event.currentTarget)), on: true }, text({ en: "Signed up. If we choose it, it stands here for a month.", de: "Gemeldet. Wenn wir ihn auswählen, steht er hier einen Monat lang." }))
  }

  return (
    <form key={`${guildId}${Boolean(signed)}`} onSubmit={submit} className="mt-5 grid gap-4">
      <label className="grid gap-1.5 font-medium">{text({ en: "Server", de: "Server" })}<select value={guildId} onChange={(event) => setGuildId(event.target.value)} className="field">{guilds.map((guild) => <option key={guild.id} value={guild.id}>{guild.name}</option>)}</select></label>
      <label className="grid gap-1.5 font-medium">{text({ en: "What is going on there?", de: "Was ist dort los?" })}<textarea name="about" required minLength={20} maxLength={400} rows={3} defaultValue={signed?.about} className="field" /></label>
      <label className="grid gap-1.5 font-medium">{text({ en: "Invite, if you want visitors", de: "Einladung, wenn du Besuch möchtest" })}<input name="invite" type="url" maxLength={120} defaultValue={signed?.invite ?? ""} placeholder="https://discord.gg/…" className="field" /></label>
      <label className="flex items-start gap-3 text-foreground/80">
        <input type="checkbox" required defaultChecked={Boolean(signed)} className="mt-1 size-4 shrink-0 accent-primary" />
        {text({ en: "If my server is chosen, you may show its name, this text and the invite here. I can take that back here at any time.", de: "Wird mein Server ausgewählt, dürft ihr Name, Text und Einladung hier zeigen. Das kann ich hier jederzeit zurücknehmen." })}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{signed ? text({ en: "Change", de: "Ändern" }) : text({ en: "Sign up", de: "Melden" })}</button>
        {signed && <button type="button" disabled={busy} onClick={() => void send({ on: false }, text({ en: "Taken back. The server is no longer shown.", de: "Zurückgenommen. Der Server wird nicht mehr gezeigt." }))} className="btn btn-line disabled:opacity-60">{text({ en: "Take back", de: "Zurücknehmen" })}</button>}
      </div>
      {note && <p role="status" className={note.good ? "text-foreground/80" : "text-amber-300"}>{note.words}</p>}
    </form>
  )
}
