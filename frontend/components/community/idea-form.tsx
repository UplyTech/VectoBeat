"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { useText } from "@/lib/ui-language"
import { CheckRow } from "./check-row"
import { useCommunity } from "./use-community"

export function IdeaForm({ mails }: { mails: boolean }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setNote(null)
    try {
      const { waiting } = await ask<{ waiting: boolean }>("/api/community/ideas", { method: "POST", data: Object.fromEntries(new FormData(form)) })
      form.reset()
      setNote({ good: true, words: waiting ? text({ en: "Thank you. We take a short look at it first, then everybody can vote.", de: "Danke. Wir sehen kurz drüber, dann können alle abstimmen." }) : text({ en: "Your idea is on the list, with your vote.", de: "Deine Idee steht auf der Liste, mit deiner Stimme." }) })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={(event) => void send(event)} className="grid gap-5">
      <h2 className="text-3xl font-extrabold">{text({ en: "Suggest something", de: "Etwas vorschlagen" })}</h2>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Your idea in one sentence", de: "Deine Idee in einem Satz" })}
        <input name="title" required minLength={8} maxLength={140} className="field" />
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "What would you use it for?", de: "Wofür würdest du es brauchen?" })}
        <textarea name="body" required minLength={10} maxLength={2000} rows={4} className="field" />
      </label>
      <p className="text-foreground/75">{text({ en: "Once it is done, the bot writes to you on Discord.", de: "Wenn sie fertig ist, schreibt dir der Bot auf Discord." })}</p>
      <CheckRow step="mail-ideas" start={mails} label={text({ en: "Send me a mail then, too", de: "Schick mir dann auch eine Mail" })} hint={text({ en: "Every mail has a link to switch it off.", de: "In jeder Mail steht ein Link zum Abbestellen." })} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{text({ en: "Suggest it", de: "Vorschlagen" })}</button>
        <p role="status" className={note?.good === false ? "text-amber-300" : "text-foreground/80"}>{note?.words}</p>
      </div>
    </form>
  )
}
