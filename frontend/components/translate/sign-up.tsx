"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCommunity } from "@/components/community/use-community"
import type { OwnEntry, TranslatorState } from "@/lib/community/translators"
import type { Words } from "@/lib/i18n/translate"
import type { Progress } from "@/lib/translations"
import { useText } from "@/lib/ui-language"

const STATES: Record<TranslatorState, Words> = {
  waiting: { en: "Your sign-up is with us. We read every one ourselves and answer as a private message on Discord.", de: "Deine Anmeldung ist bei uns. Wir lesen jede selbst und antworten dir als private Nachricht auf Discord." },
  in: { en: "You translate with us. Thank you.", de: "Du übersetzt mit uns. Danke dir." },
  out: { en: "This time it did not work out.", de: "Dieses Mal hat es nicht geklappt." },
}

/** Sign up as a translator for a language. What somebody has already signed up for stands above the form. */
export function TranslatorForm({ languages, entries, start, named }: { languages: Progress[]; entries: OwnEntry[]; start: string | null; named: boolean }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const free = languages.filter((language) => !entries.some((entry) => entry.language === language.code && entry.state !== "out"))

  const send = async (data: Record<string, unknown>, done: string) => {
    setBusy(true)
    setNote(null)
    try {
      await ask("/api/translate/me", { method: "POST", data })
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
    void send({ step: "sign-up", language: form.get("language"), wish: form.get("wish"), showName: form.get("showName") === "on" }, text({ en: "Signed up. We will get back to you.", de: "Angemeldet. Wir melden uns bei dir." }))
  }

  return (
    <div className="grid gap-10 lg:grid-cols-2">
      {entries.length > 0 && (
        <ul className="lg:order-2">
          {entries.map((entry) => (
            <li key={entry.language} className="border-t border-border py-5 last:border-b">
              <p lang={entry.language} className="text-xl font-semibold">{entry.languageName}</p>
              <p className="mt-1 max-w-[56ch] text-foreground/75">{text(STATES[entry.state])}</p>
              {entry.message && <p className="mt-2 max-w-[56ch] whitespace-pre-wrap break-words border-l-2 border-primary pl-4">{entry.message}</p>}
              <div className="mt-3 flex flex-wrap gap-3">
                {entry.state === "in" && <Link href={`/control-panel/translate?language=${entry.language}`} className="btn btn-sm btn-flow">{text({ en: "Open the translations", de: "Übersetzungen öffnen" })}</Link>}
                {entry.state !== "out" && <button type="button" disabled={busy} onClick={() => void send({ step: "stop", language: entry.language }, text({ en: "Your entry is deleted.", de: "Dein Eintrag ist gelöscht." }))} className="btn btn-sm btn-line disabled:opacity-50">{entry.state === "in" ? text({ en: "Stop translating", de: "Nicht mehr übersetzen" }) : text({ en: "Take back", de: "Zurücknehmen" })}</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <div>
        {free.length > 0 && (
          <form onSubmit={submit} className="grid max-w-xl gap-5">
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Language", de: "Sprache" })}
              <select key={start} name="language" defaultValue={free.some((entry) => entry.code === start) ? start! : undefined} className="field">{free.map((entry) => <option key={entry.code} value={entry.code} lang={entry.code}>{entry.name}</option>)}</select>
            </label>
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Why would you like to do this, and how well do you know the language?", de: "Warum möchtest du mitmachen, und wie gut kannst du die Sprache?" })}
              <textarea name="wish" rows={4} required minLength={10} maxLength={1000} className="field" />
            </label>
            <label className="flex items-start gap-3">
              <input type="checkbox" name="showName" defaultChecked={named} className="mt-1 size-5 shrink-0 accent-primary" />
              {text({ en: "You may show my Discord name on this page. I can take that back at any time.", de: "Ihr dürft meinen Discord-Namen auf dieser Seite zeigen. Das kann ich jederzeit zurücknehmen." })}
            </label>
            <div><button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{text({ en: "Sign up", de: "Anmelden" })}</button></div>
          </form>
        )}
        {note && <p role="status" className={note.good ? "mt-4 text-foreground/80" : "mt-4 text-amber-300"}>{note.words}</p>}
      </div>
    </div>
  )
}
