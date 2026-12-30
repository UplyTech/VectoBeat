"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import type { Tester, TesterState } from "@/lib/community/testers"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

const STATES: Record<TesterState, Words> = {
  waiting: { en: "Your sign-up is with us. As soon as you are in, your server has Pro.", de: "Deine Anmeldung ist bei uns. Sobald du dabei bist, hat dein Server Pro." },
  in: { en: "You are in. Thank you! New things reach your server first from now on.", de: "Du bist dabei. Danke dir! Neues kommt ab jetzt zuerst auf deinen Server." },
  out: { en: "This time it did not work out, or your test is over. You can still be there next time.", de: "Dieses Mal hat es nicht geklappt, oder dein Test ist vorbei. Beim nächsten Mal kannst du wieder dabei sein." },
}

/** Sign up for the test, change what was written, or stop. */
export function TesterForm({ guilds, own }: { guilds: Array<{ id: string; name: string }>; own: Tester | null }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  // The bot may have been removed from the server in the meantime.
  const servers = own && !guilds.some((guild) => guild.id === own.guildId) ? [{ id: own.guildId, name: own.guildName }, ...guilds] : guilds

  const send = async (path: string, data: Record<string, unknown>, done: string) => {
    setBusy(true)
    setNote(null)
    try {
      await ask(path, { method: "POST", data })
      setNote({ good: true, words: done })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const guildId = own?.state === "in" ? own.guildId : form.get("guildId")
    void send("/api/community/servers", { step: "test", guildId, wish: form.get("wish"), showName: form.get("showName") === "on" }, own ? text({ en: "Changed.", de: "Geändert." }) : text({ en: "Signed up. We read every sign-up ourselves.", de: "Angemeldet. Wir lesen jede Anmeldung selbst." }))
  }

  return (
    <form onSubmit={submit} className="mt-6 grid max-w-xl gap-5">
      {own && <p className="text-lg text-[#e4d8ff]">{text(STATES[own.state])}</p>}
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Server", de: "Server" })}
        <select name="guildId" defaultValue={own?.guildId} disabled={own?.state === "in"} className="field disabled:opacity-60">{servers.map((guild) => <option key={guild.id} value={guild.id}>{guild.name}</option>)}</select>
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "What would you like to try out most? (optional)", de: "Was möchtest du am liebsten ausprobieren? (freiwillig)" })}
        <textarea name="wish" rows={3} maxLength={500} defaultValue={own?.wish} className="field" />
      </label>
      <label className="flex items-start gap-3">
        <input type="checkbox" name="showName" defaultChecked={own?.showName} className="mt-1 size-4 shrink-0 accent-primary" />
        {text({ en: "You may show my Discord name on this page when I am in. I can take that back at any time.", de: "Ihr dürft meinen Discord-Namen auf dieser Seite zeigen, wenn ich dabei bin. Das kann ich jederzeit zurücknehmen." })}
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={busy} className="btn btn-lg btn-flow disabled:opacity-60">{own ? text({ en: "Save", de: "Speichern" }) : text({ en: "Sign up", de: "Anmelden" })}</button>
        {own && <button type="button" disabled={busy} onClick={() => void send("/api/community/me", { step: "leave-test" }, text({ en: "You are out, and your entry is deleted.", de: "Du bist raus, und dein Eintrag ist gelöscht." }))} className="btn btn-lg btn-line disabled:opacity-60">{own.state === "in" ? text({ en: "Stop testing", de: "Test beenden" }) : text({ en: "Take back", de: "Zurücknehmen" })}</button>}
      </div>
      {note && <p role="status" className={note.good ? "text-[#e4d8ff]" : "text-amber-300"}>{note.words}</p>}
    </form>
  )
}
